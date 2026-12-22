import {PerspectiveCamera} from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const angles = {
  front: [0, 0, 1],
  30: [0.5, 0, 0.8660254],
  32: [0.52991926, 0, 0.8480481],
  45: [1, 0, 1],
  side: [1, 0, 0],
  back: [0, 0, -1],
  top: [0, 1, 0.0001],
  eyes: [0, 0, 1],
  zipper: [0, 0, -1]
}
// Values are azimuth, elevation, target in metres and distance relative to the main view.
const details = {
  oblique: [-105.158, -28.012, 0, 0.174, 0.034, 1.09],
  temple: [-105.158, -28.012, -0.069, 0.2, 0.045, 0.24],
  'temple-other': [105.158, -28.012, 0.069, 0.2, 0.045, 0.24],
  // Keep bookmarked camera angles available.
  'outer-eye': [36, 0, 0.039, 0.177, 0.092, 0.2],
  'rear-crown': [180, 8, -0.032, 0.256, -0.048, 0.31],
  lip: [56, -12, 0.022, 0.091, 0.125, 0.275],
  'brow-front': [0, 0, 0, 0.191, 0.106, 0.45],
  'brow-45': [45, 0, 0.014, 0.191, 0.106, 0.355],
  'brow-side': [90, 0, 0.014, 0.191, 0.106, 0.3]
}

export function createCamera(surface, frameElement, backend, store, invalidate, signal) {
  const {canvas, renderer} = backend
  const camera = new PerspectiveCamera(13.35, 1, 0.005, 5)
  const ctl = new OrbitControls(camera, canvas)
  ctl.enablePan = false
  ctl.autoRotateSpeed = 1.2
  let D
  function resize() {
    const W = surface.clientWidth,
      H = surface.clientHeight
    if (!W || !H) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(W, H)
    const zoom = D ? D / ctl.getDistance() : 1
    // Frame the full bust between the title and the dock, including phone safe areas.
    const frame = frameElement.getBoundingClientRect()
    D = 1.97 * Math.max((0.73 * H) / Math.max(1, frame.height), (0.795 * H) / W)
    ctl.minDistance = D * 0.18
    ctl.maxDistance = D * 2
    camera.far = D * 3
    camera.setViewOffset(W, H, 0, (H - frame.top - frame.bottom) / 2, W, H)
    if (ctl.getDistance())
      camera.position
        .sub(ctl.target)
        .setLength(D / zoom)
        .add(ctl.target)
    invalidate()
  }

  function preset(name) {
    if (Object.hasOwn(details, name)) return showDetail(name)
    const eyes = name === 'eyes',
      zipper = name === 'zipper'
    ctl.target.set(0, zipper ? 0.149 : 0.174, eyes ? 0.029 : zipper ? -0.092 : 0.034)
    const distance = eyes ? D / 2.6 : zipper ? D / 1.61 : D
    camera.position
      .set(...angles[name])
      .setLength(distance)
      .add(ctl.target)
    ctl.update()
    invalidate()
  }
  function showDetail(view) {
    const [azimuth, elevation, x, y, z, distance] = details[view]
    const a = (azimuth * Math.PI) / 180,
      b = (elevation * Math.PI) / 180
    ctl.target.set(x, y, z)
    camera.position
      .set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))
      .setLength(D * distance)
      .add(ctl.target)
    ctl.update()
    invalidate()
  }

  resize()
  window.addEventListener('resize', resize, {signal})
  ctl.addEventListener('change', invalidate)
  ctl.addEventListener('start', () => store.rotate(false))
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (event.buttons) store.activeView.value = null
    },
    {signal}
  )
  signal.addEventListener('abort', () => ctl.dispose(), {once: true})
  return {
    camera,
    preset,
    snapshot() {
      return {
        target: ctl.target.clone(),
        offset: camera.position.clone().sub(ctl.target).divideScalar(D),
        spin: store.spin.peek(), view: store.activeView.peek()
      }
    },
    restore(pose) {
      ctl.target.copy(pose.target)
      camera.position.copy(pose.offset).multiplyScalar(D).add(ctl.target)
      ctl.update()
      store.activeView.value = pose.view
      store.rotate(pose.spin)
      invalidate()
    },
    rotate(on) {
      ctl.autoRotate = on
    },
    zoom(direction) {
      camera.position
        .sub(ctl.target)
        .multiplyScalar(1.15 ** -direction)
        .add(ctl.target)
      ctl.update()
    },
    update(delta) {
      ctl.update(delta)
    },
    get percent() {
      return Math.round((D / ctl.getDistance()) * 100)
    }
  }
}
