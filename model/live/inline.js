import { mountLive } from './view.mjs'
import stage from './stage.html'

// Each tracker is fetched only when enabled. Each entry is an
// independent gzip stream from the verified offline bundle (see pack.py).
async function readTracking(url, signal) {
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
  const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)))
  let offset = 4 + length
  const files = {}
  for (const [name, size] of parts) {
    signal.throwIfAborted()
    const packed = new Uint8Array(bytes, offset, size)
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    files[name] = await new Response(stream).arrayBuffer()
    offset += size
  }
  return files
}

export async function mount(host, avatar, trackingURL, signal, handsURL, hmrURL) {
  const shadow = host.shadowRoot || host.attachShadow({mode: 'open'})
  shadow.innerHTML = stage
  const root = shadow.querySelector('.studio')
  signal.addEventListener('abort', () => shadow.replaceChildren(), {once: true})
  const sources = {base: trackingURL, hands: handsURL, hmr: hmrURL}
  await mountLive(root, avatar, (camera, kind = 'base') => readTracking(sources[kind], camera), signal)
}
