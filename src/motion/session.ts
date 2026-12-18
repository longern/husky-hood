import type {Assets} from '../app/assets'

type Player = typeof import('./player')

// A distinct URL on retry bypasses the browser's failed module map entry.
// The large tracking packages stay behind the live player's permission checks.
export async function loadSession(host: HTMLElement, assets: Assets, attempt: number, signal: AbortSignal) {
  const entry = new URL(assets.motion.url, document.baseURI)
  if (attempt) entry.searchParams.set('retry', String(attempt))
  const [player, model]: [Player, ArrayBuffer] = await Promise.all([
    import(/* @vite-ignore */ entry.href),
    fetch(assets.avatar.url, {signal, cache: 'force-cache'}).then(response => {
      if (!response.ok) throw new Error('VRM: HTTP ' + response.status)
      return response.arrayBuffer()
    })
  ])
  signal.throwIfAborted()
  await player.mount(host, model, assets, signal)
}
