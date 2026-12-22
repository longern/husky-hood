import {createBackend} from './backend.js'
import {createCamera} from './camera.js'
import {createModel} from './model.js'
import type {Store} from '../app/store'

// Only the foreground viewer owns a device. Keep source files and camera
// coordinates across sessions, never a live renderer, scene or resize handler.
export async function startViewer(surface: HTMLElement, frame: HTMLElement, store: Store, lifetime: AbortSignal) {
  let current: AbortController | undefined
  let pose: ReturnType<ReturnType<typeof createCamera>['snapshot']> | undefined
  const files = new Map<string, Blob>()
  let fallback = false

  async function start(forceWebGL: boolean) {
    current = new AbortController()
    const session = current
    const {signal} = session
    signal.addEventListener('abort', store.disconnect, {once: true})
    async function bytes(url: string) {
      signal.throwIfAborted()
      let file = files.get(url)
      if (!file) {
        const response = await fetch(url, {signal})
        if (!response.ok) throw new Error('Viewer asset HTTP ' + response.status)
        file = await response.blob()
        signal.throwIfAborted()
        files.set(url, file)
      }
      const data = await file.arrayBuffer()
      signal.throwIfAborted()
      return data
    }
    let dirty = true
    const invalidate = () => { dirty = true }
    const ready = () => { store.phase.value = 'ready' }
    function lost(error: unknown) {
      if (signal.aborted) return
      console.warn('Rendering device lost', error)
      session.abort()
      if (!forceWebGL && !lifetime.aborted) {
        fallback = true
        void start(true).catch(fail)
      } else if (!lifetime.aborted) fail(error)
    }

    try {
      const backend = await createBackend(surface, forceWebGL, signal, invalidate, ready, lost)
      signal.throwIfAborted()
      store.status.value = backend.label
      const model = await createModel(backend.renderer, store.assets, invalidate, signal, bytes)
      signal.throwIfAborted()
      store.hasGrain.value = model.hasGrain
      const orbit = createCamera(surface, frame, backend, store, invalidate, signal)
      await store.connect({
        setShell: model.setShell, loadEyes: model.loadEyes, apply: model.apply,
        rotate: orbit.rotate, preset: orbit.preset, zoom: orbit.zoom
      }, pose ? undefined : location.search)
      signal.throwIfAborted()
      if (pose) orbit.restore(pose)
      signal.addEventListener('abort', () => { pose = orbit.snapshot() }, {once: true})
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
    if (lifetime.aborted || store.motion.peek()) return
    console.error('Viewer unavailable', error)
    store.phase.value = 'error'
    store.status.value = '未连接'
  }
  // subscribe fires immediately, including when the dynamic import resolved
  // after entering motion capture. Abort pending loads as well as active loops.
  const unsubscribe = store.motion.subscribe(live => {
    if (live) {
      current?.abort()
      current = undefined
    } else if (store.phase.peek() !== 'error') {
      void start(fallback).catch(fail)
    }
  })
  lifetime.addEventListener('abort', () => {
    unsubscribe()
    current?.abort()
    files.clear()
  }, {once: true})
}
