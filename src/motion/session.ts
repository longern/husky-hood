import type {Assets} from '../app/assets'
import type * as Studio from './studio'

// Load only the control surface here. Renderer failures stay inside the stage.
export async function loadSession(host: HTMLElement, assets: Assets, attempt: number, signal: AbortSignal) {
  const entry = new URL(assets.studio.url, document.baseURI)
  if (attempt) entry.searchParams.set('retry', String(attempt))
  const studio: typeof Studio = await import(/* @vite-ignore */ entry.href)
  signal.throwIfAborted()
  const shadow = host.shadowRoot || host.attachShadow({mode: 'open'})
  signal.addEventListener('abort', () => shadow.replaceChildren(), {once: true})
  await studio.mount(shadow, assets, signal)
}
