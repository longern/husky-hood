import {useLayoutEffect, useRef, useState} from 'preact/hooks'
import {Header} from '../ui/Header'
import {Toolbar} from '../ui/Toolbar'
import {MotionDialog} from '../motion/MotionDialog'
import {createStore, type Store} from './store'
import type {Assets} from './assets'

function Viewport({store}: {store: Store}) {
  const surface = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const idle = store.phase.value === 'idle'
  useLayoutEffect(() => {
    if (idle) return
    const lifetime = new AbortController()
    const {signal} = lifetime
    async function mount() {
      const {startViewer} = await import('../viewer/index')
      if (!signal.aborted) await startViewer(surface.current!, frame.current!, store, signal)
    }
    mount().catch(error => {
      if (signal.aborted) return
      console.error(error)
      store.phase.value = 'error'
      store.status.value = '未连接'
    })
    return () => lifetime.abort()
  }, [store, idle])
  return <main aria-label="S18 三维预览">
    <div ref={surface} id="surface" />
    <div ref={frame} id="frame" />
    {idle && <button id="loadModel" onClick={() => { store.phase.value = 'loading' }}>加载模型</button>}
    <div id="wait" role="status" hidden={idle || store.phase.value === 'ready'}>
      {store.phase.value === 'error' ? '模型加载失败，请检查网络并刷新，或直接下载 GLB' : '正在加载头模和头套…'}
    </div>
  </main>
}

function Caption({store}: {store: Store}) {
  return <article class={store.zoom.value > 125 ? 'zoomed' : ''}>
    <h1>哈士奇乳胶头套 <span>S18</span></h1>
    <p><i class="palette" aria-hidden="true" />三色涂装<span>·</span>镂空眼孔<span>·</span>头围 56 cm</p>
  </article>
}

export function App({assets}: {assets: Assets}) {
  const [store] = useState(() => createStore(assets))
  return <>
    <Viewport store={store} />
    <Header store={store} />
    <Caption store={store} />
    <Toolbar store={store} />
    <MotionDialog store={store} />
  </>
}
