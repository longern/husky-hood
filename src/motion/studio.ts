import {startStudio} from '../../model/live/stage-session.mjs'
import {setupLibrary} from '../../model/live/avatar-library.mjs'
import {loadAvatar} from '../../model/live/avatar-source.mjs'
import {readMotionAsset} from '../../model/live/remote-assets.mjs'
import desktopStyle from '../../model/live/desktop.css?inline'
import libraryStyle from '../../model/live/library.css?inline'
import style from '../../model/live/stage.css?inline'
import stage from '../../model/live/stage.html?raw'
import type {Asset, Assets} from '../app/assets'

// Only the compressed, verified package is cached. Decompressed buffers
// are transferred to workers and cannot be reused by the next session.
async function readTracking(asset: Asset, signal: AbortSignal) {
  const bytes = await readMotionAsset(asset, signal, undefined)
  const length = new DataView(bytes).getUint32(0, true)
  const parts: [string, number][] = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)))
  let offset = 4 + length
  const files: Record<string, ArrayBuffer> = {}
  for (const [name, size] of parts) {
    signal.throwIfAborted()
    const packed = new Uint8Array(bytes, offset, size)
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    files[name] = await new Response(stream).arrayBuffer()
    offset += size
  }
  return files
}

let retries = 0
export async function mount(host: ShadowRoot | HTMLElement, assets: Assets, signal: AbortSignal, onReady?: (view: unknown) => void) {
  host.innerHTML = '<style>' + style + libraryStyle + desktopStyle + '</style>' + stage
  const root = host.querySelector('.studio')!
  const sources = {base: assets.tracking, full: assets.poseFull, lite: assets.poseLite, face: assets.face, hands: assets.hands, hmr: assets.hmr, glr: assets.glr}
  const library = await setupLibrary(root, assets, signal)
  if (signal.aborted) return
  await startStudio(root, {
    library, assets,
    signal, onReady,
    loadAvatar: (transfer: AbortSignal, progress: (percent: number, cached: boolean) => void, asset: Asset) =>
      loadAvatar(() => new Worker(new URL('../../model/live/avatar-worker.mjs', import.meta.url),
        {type: 'module', name: 'Husky avatar'}),
        {...asset, url: new URL(asset.url, document.baseURI).href}, transfer, progress),
    async loadRenderer() {
      const entry = new URL(assets.motion.url, document.baseURI)
      if (retries) entry.searchParams.set('retry', String(retries))
      try {
        return await import(/* @vite-ignore */ entry.href)
      } catch (error) {
        // Failed ES module imports remain in the module map until reload.
        retries++
        throw error
      }
    },
    readTracking: (camera: AbortSignal, kind: keyof typeof sources = 'base') => readTracking(sources[kind], camera)
  })
}
