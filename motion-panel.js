import {closePanel} from './toolbar.js'

// The viewer stays mounted, preserving its orbit, zoom, material and eye print.
// Only this small dialog controller is part of the initial bundle.
export function setupMotionPanel() {
  const dialog = document.getElementById('liveDialog')
  const host = document.getElementById('liveHost')
  const launch = document.getElementById('liveOpen')
  const notice = document.getElementById('liveNotice')
  const message = document.getElementById('liveMessage')
  const retry = document.getElementById('liveRetry')
  let session
  let attempt = 0

  function release() {
    session?.abort()
    session = null
    host.removeAttribute('data-clean')
    host.hidden = true
  }

  async function load() {
    release()
    session = new AbortController()
    const {signal} = session
    notice.hidden = false
    retry.hidden = true
    message.textContent = '正在加载 S17b 动捕角色…'
    try {
      const {module, avatar, tracking, hands, hmr} = dialog.dataset
      const entry = new URL(module, document.baseURI)
      if (attempt) entry.searchParams.set('retry', attempt)
      const [player, model] = await Promise.all([
        import(entry.href),
        fetch(avatar, {signal, cache: 'force-cache'}).then(response => {
          if (!response.ok) throw new Error('VRM: HTTP ' + response.status)
          return response.arrayBuffer()
        })
      ])
      if (signal.aborted) return
      await player.mount(host, model, tracking, signal, hands, hmr)
      if (signal.aborted) return
      host.hidden = false
      notice.hidden = true
    } catch (error) {
      if (signal.aborted) return
      release()
      attempt++
      console.error('Motion preview failed', error)
      message.textContent = '动捕加载失败，请检查网络和浏览器的 WebGPU 支持。'
      retry.hidden = false
    }
  }

  function close() {
    release()
    dialog.close()
  }

  launch.onclick = () => {
    closePanel()
    dialog.showModal()
    load()
  }
  retry.onclick = load
  document.getElementById('liveHome').onclick = close
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  window.addEventListener('pagehide', () => { if (dialog.open) close() })
  return dialog
}
