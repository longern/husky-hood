import type {Asset} from '../app/assets'
import {gazes} from '../app/options'
import type {Store} from '../app/store'
import {Icon, type IconName} from './Icon'
import {Panel} from './Panel'

function Download({id, file, icon, label, print}: {
  id: string; file: Asset; icon: IconName; label: string; print?: string
}) {
  const format = file.name.split('.').pop()!.toUpperCase()
  return <a id={id} data-icon={icon} href={file.url} download={file.name}>
    <Icon name={icon} />
    <span>{print ? label + ' · ' : label}{print && <span id="printName">{print}</span>}
      <small>{format} · <span data-size={file.name}>{file.size}</span></small>
    </span>
    <Icon name="download" />
  </a>
}

function Downloads({store}: {store: Store}) {
  const files = store.assets
  const print = store.eyeFile.value === files.eyes ? gazes.original : gazes[store.options.value.gaze]
  return <Panel store={store} id="downloads" label="下载" icon="download" title="S18 头套">
    <Download id="saveMask" file={files.hood} icon="cube" label="头套模型" />
    <Download id="blend" file={files.blend} icon="mesh" label="Blender 工程" />
    <Download id="guide" file={files.guide} icon="paint" label="上色参考" />
    <Download id="design" file={files.design} icon="paper" label="设计图与尺寸剖面" />
    <Download id="designImage" file={files.designImage} icon="layers" label="三视图" />
    <h2>S18 单片式 PVC 眼片</h2>
    <Download id="eyeMeshFile" file={store.eyeFile.value} icon="eye" label="冲孔眼片" print={print} />
    <Download id="pattern" file={files.pattern} icon="paper" label="四款眼片纸样（1∶1）" />
    <p class="fitNote">眼片需另做内侧固定。口鼻封闭，眼片遮光，仅供假人试装。</p>
  </Panel>
}

export function Header({store}: {store: Store}) {
  return <header>
  <div class="brand">
    <svg viewBox="0 0 40 40" aria-hidden="true" fill="currentColor">
      <path d="M3.5 2.5q-.7-1.6 1-.9L15 8l5-1 5 1L35.5 1.6q1.7-.7 1 .9l-1.3 12 3.2 9.3L29 30l-5.5 6.5-3.5 1-3.5-1L11 30l-9.4-6.2 3.2-9.3z"/>
      <path fill="#fcfdff" d="M6.2 5.5l5 4.5-3.9 3.6zm27.6 0-5 4.5 3.9 3.6zM20 12l2.5 10 6-6.9 4.1 1.5 2.6 6.3-8.5 5.3-4.6 5.4-2.1.5-2.1-.5-4.6-5.4-8.5-5.3 2.6-6.3 4.1-1.5 6 6.9z"/>
      <path d="M10 19.6l6.5 2.1-1.1 2.1-3.3-1.5zm20 0-6.5 2.1 1.1 2.1 3.3-1.5zM16.8 28.8Q20 27.2 23.2 28.8L22 31.2l-2 1.2-2-1.2z"/>
    </svg>
    Headform
  </div>
    <span id="status" hidden={store.phase.value === 'idle'}>{store.status.value}</span>
    <button id="liveOpen" class="glass" data-icon="motion" aria-haspopup="dialog" aria-controls="liveDialog"
      onClick={() => { store.panel.value = null; store.motion.value = true }}>
      <Icon name="motion" />动捕
    </button>
    <Downloads store={store} />
  </header>
}
