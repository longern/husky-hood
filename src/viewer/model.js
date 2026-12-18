import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createShellPreview} from './dome.js'
import {loadEyes} from './eye-prints.js'
import {createEyePaint} from './eye-paint.js'
import {lightStudio, contactShadow, shadeHead} from './studio.js'
import {shadeLatex} from './latex.js'

async function loadModel(loader, url, signal) {
  const response = await fetch(url, {signal})
  if (!response.ok) throw new Error('Model HTTP ' + response.status)
  return loader.parseAsync(await response.arrayBuffer(), '')
}

export async function createModel(renderer, assets, invalidate, signal) {
  const scene = new T.Scene()
  const loader = new GLTFLoader()
  const [modelFile, hoodFile, grainMap, occlusion] = await Promise.all([
    loadModel(loader, assets.head.url, signal),
    loadModel(loader, assets.hood.url, signal),
    renderer.backend.isCPU
      ? null
      : new T.TextureLoader().loadAsync(assets.grain.url).catch((error) => {
          console.warn('Latex normal map unavailable', error)
          return null
        }),
    renderer.backend.isCPU
      ? null
      : new T.FileLoader()
          .setResponseType('arraybuffer')
          .loadAsync(assets.shadow.url)
          .catch((error) => {
            console.warn('Hood occlusion unavailable', error)
            return null
          })
  ])
  signal.throwIfAborted()
  const model = modelFile.scene,
    hood = hoodFile.scene
  const mask = new T.Group()
  const inserts = new T.Group()
  const insertLayers = []
  // Draw only the nearest wall. A thin-walled shell has both an inner and
  // an outer surface, which otherwise accumulate opacity over the wearer.
  const depthOnly = new T.MeshBasicMaterial({colorWrite: false, depthWrite: true})
  function depthLayer(mesh) {
    const pass = new T.Mesh(mesh.geometry, depthOnly)
    pass.renderOrder = 10
    mesh.add(pass)
    return {mesh, pass}
  }
  function updateShell({translucent, opacity}) {
    const alpha = translucent ? opacity / 100 : 1
    for (const {mesh, pass} of [...hood.userData.layers, ...insertLayers]) {
      pass.visible = translucent && !mesh.material.wireframe
      mesh.castShadow = !translucent
      const m = mesh.material
      if (m.transparent !== translucent) {
        m.transparent = translucent
        m.depthWrite = !translucent
        m.needsUpdate = true
      }
      m.opacity = alpha
    }
  }
  const shell = hood.getObjectByName('Latex')
  const setGrain = grainMap ? shadeLatex(shell, grainMap) : null
  if (!grainMap) shell.material.roughness = 0.4
  const parts = hood.getObjectsByProperty('isMesh', true)
  const mats = parts.map((part) => part.material)
  for (const part of parts) {
    part.castShadow = part.receiveShadow = true
    part.material.userData.base = part.material.roughness
  }
  hood.userData.layers = parts.map(depthLayer)
  const setShell = createShellPreview(hood, depthLayer, assets, signal)
  mask.add(hood, inserts)

  scene.add(mask)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap

  const headGeometry = model.getObjectByProperty('isMesh', true).geometry
  // Both maps follow the original AM-056 vertex order. Only the shading
  // changes when the perforated PVC and its frame are removed.
  const count = headGeometry.attributes.position.count
  const shadows = occlusion?.byteLength === 2 * count ? new Uint8Array(occlusion) : null
  const mat = shadeHead(headGeometry, shadows?.subarray(0, count), mask, shell)
  model.traverse((o) => {
    if (o.isMesh) {
      o.material = mat
      o.receiveShadow = true
    }
  })
  const setEyePaint = createEyePaint(headGeometry)
  scene.add(model)
  lightStudio(scene, renderer)
  const shadow = contactShadow(headGeometry)
  scene.add(shadow)

  let eyes, last
  async function ensureEyes() {
    if (!eyes) {
      eyes = await loadEyes(loader, assets, signal)
      for (const piece of eyes.part.getObjectsByProperty('isMesh', true)) {
        piece.receiveShadow = true
        piece.material.wireframe = last.mesh
        mats.push(piece.material)
        insertLayers.push(depthLayer(piece))
      }
      inserts.add(eyes.part)
    }
    return eyes.hasPrints
  }

  function apply(options) {
    mask.visible = options.mask
    model.visible = options.head
    inserts.visible = options.eyeMesh
    if (options.grain !== last?.grain) setGrain?.(options.grain)
    if (options.eyePaint !== last?.eyePaint) setEyePaint(options.eyePaint)
    if (shadows && options.eyeMesh !== last?.eyeMesh) {
      const attribute = headGeometry.getAttribute('hoodShadow')
      const start = options.eyeMesh ? count : 0
      for (let i = 0; i < count; i++) attribute.array[i] = shadows[start + i] / 255
      attribute.needsUpdate = true
    }
    if (options.finish !== last?.finish) {
      for (const m of mats) {
        if (!m.name.startsWith('Eye') && m.userData.base !== undefined)
          m.roughness = Math.min(1, m.userData.base * [2, 1, 0.64][options.finish])
      }
    }
    if (options.mesh !== last?.mesh) {
      for (const m of [...mats, mat]) {
        m.wireframe = options.mesh
        m.needsUpdate = true
      }
    }
    updateShell(options)
    last = options
    invalidate()
    return eyes?.select(options.gaze) ?? null
  }
  signal.addEventListener(
    'abort',
    () => {
      const resources = new Set([grainMap])
      scene.traverse((object) => {
        if (object.isMesh) {
          resources.add(object.geometry)
          resources.add(object.material)
          resources.add(object.material.map)
        }
        if (object.shadow) resources.add(object.shadow)
      })
      for (const resource of resources) resource?.dispose()
    },
    {once: true}
  )
  return {
    scene,
    hasGrain: !!grainMap,
    setShell,
    loadEyes: ensureEyes,
    apply,
    updateShadow(camera) {
      shadow.visible = model.visible && camera.position.y > 0
    }
  }
}
