import {createBackend} from './backend.js'
import {createCamera} from './camera.js'
import {createModel} from './model.js'
import type {Store} from '../app/store'

// One lifetime for the viewport, one shorter lifetime per GPU device. Losing
// a device while a GLB is loading must not leave an old canvas or loop behind.
export async function startViewer(surface: HTMLElement, frame: HTMLElement, store: Store, lifetime: AbortSignal) {
  let current: AbortController
  let initialized = false
  lifetime.addEventListener('abort', () => current?.abort(), {once: true})

  async function start(forceWebGL: boolean) {
    current = new AbortController()
    const session = current
    const {signal} = session
    signal.addEventListener('abort', store.disconnect, {once: true})
    let dirty = true
    const invalidate = () => { dirty = true }
    const ready = () => { store.phase.value = 'ready' }
    function lost(error: unknown) {
      if (signal.aborted) return
      console.warn('Rendering device lost', error)
      session.abort()
      if (!forceWebGL && !lifetime.aborted) {
        void start(true).catch(fail)
      } else if (!lifetime.aborted) fail(error)
    }

    try {
      const backend = await createBackend(surface, forceWebGL, signal, invalidate, ready, lost)
      signal.throwIfAborted()
      store.status.value = backend.label
      const model = await createModel(backend.renderer, store.assets, invalidate, signal)
      signal.throwIfAborted()
      store.hasGrain.value = model.hasGrain
      const orbit = createCamera(surface, frame, backend, store, invalidate, signal)
      await store.connect({
        setShell: model.setShell, loadEyes: model.loadEyes, apply: model.apply,
        rotate: orbit.rotate, preset: orbit.preset, zoom: orbit.zoom
      }, initialized ? undefined : location.search)
      signal.throwIfAborted()
      initialized = true
      let prev = performance.now()
      backend.renderer.setAnimationLoop((now: number) => {
        const delta = Math.min(.05, (now - prev) / 1000)
        prev = now
        if (signal.aborted || store.motion.peek()) return
        orbit.update(delta)
        if (!dirty || backend.busy) return
        dirty = false
        model.updateShadow(orbit.camera)
        backend.render(model.scene, orbit.camera)
        store.zoom.value = orbit.percent
      })
    } catch (error) {
      if (signal.aborted) return
      session.abort()
      throw error
    }
  }

  function fail(error: unknown) {
    if (lifetime.aborted) return
    console.error('Viewer unavailable', error)
    store.phase.value = 'error'
    store.status.value = '未连接'
  }
  await start(false)
}
