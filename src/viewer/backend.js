import {WebGPURenderer} from 'three/webgpu'
import {CanvasRenderer} from './canvas-renderer.js'

export async function createBackend(surface, forceWebGL, signal, invalidate, onReady, onLost) {
  let canvas = document.createElement('canvas')
  let renderer
  surface.replaceChildren(canvas)
  try {
    renderer = new WebGPURenderer({forceWebGL, canvas, antialias: true, alpha: true})
    await renderer.init()
  } catch (error) {
    // A canvas cannot change context type after an unsuccessful GPU setup.
    console.warn('GPU rendering unavailable, using Canvas 2D', error)
    const fresh = document.createElement('canvas')
    canvas.replaceWith(fresh)
    canvas = fresh
    renderer = new CanvasRenderer(canvas)
  }
  function dispose() {
    renderer.onDeviceLost = () => {}
    renderer.setAnimationLoop(null)
    try {
      renderer.dispose?.()
    } finally {
      if (renderer.backend.isWebGPUBackend) {
        renderer.backend.context.unconfigure()
        renderer.backend.device.destroy()
      }
      canvas.remove()
    }
  }
  if (signal.aborted) {
    dispose()
    signal.throwIfAborted()
  }
  // Materials notify Three's node cache when disposed. Let the model's
  // synchronous abort listeners run before tearing that cache down.
  signal.addEventListener('abort', () => queueMicrotask(dispose), {once: true})
  renderer.onDeviceLost = onLost
  // Software adapters can lack browser compositor interop. Present their
  // WebGPU output via a CPU-readable buffer while keeping the GPU shaders.
  const backend = renderer.backend
  const software =
    backend.isWebGPUBackend &&
    (backend.device.adapterInfo?.isFallbackAdapter ||
      /swiftshader|software|llvmpipe/i.test(backend.device.adapterInfo?.description || ''))
  let busy = false,
    output
  if (software) {
    output = document.createElement('canvas')
    output.style.objectFit = 'contain'
    output.style.pointerEvents = 'none'
    canvas.after(output)
    canvas.style.opacity = '0'
  }
  async function present() {
    const device = backend.device,
      texture = backend.context.getCurrentTexture()
    const {width, height, format} = texture
    const bytesPerRow = Math.ceil(width / 64) * 256
    const buf = device.createBuffer({
      size: bytesPerRow * height,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
    })
    busy = true
    try {
      const encoder = device.createCommandEncoder()
      encoder.copyTextureToBuffer({texture}, {buffer: buf, bytesPerRow}, [width, height])
      device.queue.submit([encoder.finish()])
      await buf.mapAsync(GPUMapMode.READ)
      const src = new Uint8Array(buf.getMappedRange()),
        img = new ImageData(width, height)
      for (let y = 0; y < height; y++)
        img.data.set(src.subarray(y * bytesPerRow, y * bytesPerRow + 4 * width), 4 * y * width)
      const data = img.data,
        bgra = format.startsWith('bgra')
      for (let k = 0; k < data.length; k += 4) {
        const r = data[k],
          b = data[k + 2],
          a = data[k + 3]
        if (!a) continue
        data[k] = ((bgra ? b : r) * 255) / a
        data[k + 1] *= 255 / a
        data[k + 2] = ((bgra ? r : b) * 255) / a
      }
      if (signal.aborted) return
      if (canvas.width !== width || canvas.height !== height) {
        invalidate()
        return
      }
      output.width = width
      output.height = height
      output.style.width = canvas.style.width
      output.style.height = canvas.style.height
      output.getContext('2d').putImageData(img, 0, 0)
      onReady()
    } finally {
      buf.destroy()
      busy = false
    }
  }
  if (output) signal.addEventListener('abort', () => output.remove(), {once: true})
  return {
    canvas,
    renderer,
    label: backend.isCPU ? 'CPU 3D' : backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
    get busy() {
      return busy
    },
    render(scene, camera) {
      renderer.render(scene, camera)
      if (software)
        present().catch((error) => {
          if (!signal.aborted) onLost(error)
        })
      else onReady()
    }
  }
}
