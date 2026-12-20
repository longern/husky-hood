import { mountLive } from '../../model/live/view.mjs'
import style from '../../model/live/stage.css?inline'
import stage from '../../model/live/stage.html?raw'
import type {Assets} from '../app/assets'

// Each tracker is fetched only when enabled. Each entry is an
// independent gzip stream from the verified offline bundle (see pack.py).
async function readTracking(url: string, signal: AbortSignal) {
  let response = await fetch(url, {signal, cache: 'force-cache'})
  // A CDN edge can cache a 404 while Pages is switching releases. Retry
  // that case once under a fresh key, still tied to this asset version.
  if (response.status === 404) {
    const retry = new URL(url, document.baseURI)
    retry.searchParams.set('retry', '1')
    response = await fetch(retry, {signal, cache: 'reload'})
  }
  if (!response.ok) throw new Error('Tracking assets: HTTP ' + response.status)
  const bytes = await response.arrayBuffer()
  const header = new DataView(bytes)
  const length = header.getUint32(0, true)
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

export async function mount(host: HTMLElement, avatar: ArrayBuffer, assets: Assets, signal: AbortSignal) {
  const shadow = host.shadowRoot || host.attachShadow({mode: 'open'})
  shadow.innerHTML = '<style>' + style + '</style>' + stage
  const root = shadow.querySelector('.studio')
  signal.addEventListener('abort', () => shadow.replaceChildren(), {once: true})
  const sources = {base: assets.tracking.url, hands: assets.hands.url, hmr: assets.hmr.url, glr: assets.glr.url}
  function request(camera: AbortSignal, kind: keyof typeof sources = 'base') {
    return readTracking(sources[kind], camera)
  }
  await mountLive(root, avatar, request, signal)
}
