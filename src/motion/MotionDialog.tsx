import {useLayoutEffect, useRef, useState} from 'preact/hooks'
import type {Store} from '../app/store'
import {loadSession} from './session'

export function MotionDialog({store}: {store: Store}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const failures = useRef(0)
  const [attempt, retry] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const open = store.motion.value
  const assets = store.assets
  const close = () => { store.motion.value = false }

  useLayoutEffect(() => {
    if (!open) return
    const modal = dialog.current!
    modal.showModal()
    window.addEventListener('pagehide', close)
    return () => {
      window.removeEventListener('pagehide', close)
      modal.close()
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    const container = host.current!
    const session = new AbortController()
    setState('loading')
    loadSession(container, assets, failures.current, session.signal).then(() => {
      if (!session.signal.aborted) setState('ready')
    }).catch(error => {
      if (session.signal.aborted) return
      session.abort()
      failures.current++
      console.error('Motion preview failed', error)
      setState('error')
    })
    return () => {
      session.abort()
      container.removeAttribute('data-clean')
      setState('loading')
    }
  }, [open, attempt])

  return <dialog id="liveDialog" ref={dialog} aria-label="S18 直播动捕"
    data-module={assets.motion.url} data-avatar={assets.avatar.url} data-hmr={assets.hmr.url} data-glr={assets.glr.url}
    data-hands={assets.hands.url} data-tracking={assets.tracking.url}
    onCancel={e => { e.preventDefault(); close() }}>
    <div id="liveHost" ref={host} hidden={state !== 'ready'} />
    <button id="liveHome" title="返回头套" aria-label="返回头套" autoFocus onClick={close}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
    </button>
    <div id="liveNotice" role="status" hidden={state === 'ready'} aria-label={state === 'loading' ? '正在打开动捕界面' : undefined}>
      {state === 'error' && <span>动捕界面加载失败，请检查网络。</span>}
      {state === 'error' && <a href={assets.avatar.url} download="S18-Live-1.0.vrm">下载 VRM</a>}
      <button id="liveShellRetry" hidden={state !== 'error'} onClick={() => retry(i => i + 1)}>重新加载</button>
    </div>
  </dialog>
}
