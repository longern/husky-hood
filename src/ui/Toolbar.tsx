import {finishes, gazes, presets, type Gaze, type Switch} from '../app/options'
import type {Store, Patch} from '../app/store'
import {Icon, type IconName} from './Icon'
import {Panel} from './Panel'

type Props = {store: Store}

function pressed(active: boolean, base = '') {
  return {class: active ? (base + ' active').trim() : base, 'aria-pressed': active}
}

function Row({store, id, icon, label, controls}: Props & {
  id: Switch | Patch | 'eyeMesh'; icon: IconName; label: string; controls?: string
}) {
  const isPatch = id === 'zipper' || id === 'noEars'
  const loading = store.pendingPatch.value
  const busy = isPatch ? loading === id : id === 'eyeMesh' && store.eyeState.value === 'loading'
  const notice = id === 'zipper' ? 'zipNotice' : id === 'noEars' ? 'earNotice' : undefined
  function click() {
    if (id === 'eyeMesh') void store.eyes()
    else if (isPatch) void store.patch(id)
    else store.toggle(id)
  }
  return <button id={id} data-icon={icon} {...pressed(store.options.value[id], 'row')}
    aria-controls={controls} aria-describedby={notice} aria-busy={busy || undefined}
    disabled={isPatch ? !!loading : busy} hidden={id === 'grain' && !store.hasGrain.value}
    data-normal={id === 'grain' ? store.assets.grain.url : undefined}
    data-shadow={id === 'head' ? store.assets.shadow.url : undefined}
    data-dome={id === 'noEars' ? store.assets.dome.url : undefined}
    data-back={id === 'zipper' ? store.assets.back.url : undefined} onClick={click}>
    <Icon name={icon} />{label}
  </button>
}

function PatchSwitch({store, id}: Props & {id: Patch}) {
  const ears = id === 'noEars'
  const error = store.patchError.value === id
  const preview = ears ? store.options.value.noEars : !store.options.value.zipper
  return <>
    <Row store={store} id={id} icon={ears ? 'ears' : 'zipper'} label={ears ? '隐藏狗耳' : '后中拉链'} />
    <p id={ears ? 'earNotice' : 'zipNotice'} role="status" hidden={!error && !preview}>
      {error ? '预览加载失败，请重试' : ears ? '头顶为估算补面 · 下载保留双耳' : '无拉链仅供预览，下载保留拉链'}
    </p>
  </>
}

function Zoom({store, outside = false}: Props & {outside?: boolean}) {
  return <div class={outside ? 'zoom glass' : 'zoom'} role="group" aria-label="视图缩放"
    inert={outside && store.phase.value !== 'ready'}>
    <button data-zoom="out" aria-label="缩小" onClick={() => store.magnify(-1)}><Icon name="minus" /></button>
    <output aria-label="缩放比例" aria-live="off">{store.zoom.value}%</output>
    <button data-zoom="in" aria-label="放大" onClick={() => store.magnify(1)}><Icon name="plus" /></button>
  </div>
}

function Material({store}: Props) {
  const options = store.options.value
  return <Panel store={store} id="material" label="材质" icon="material" title="乳胶光泽">
    <div id="swatches" role="group" aria-label="乳胶光泽">
      {finishes.map((name, i) => <button key={name} {...pressed(options.finish === i)}
        onClick={() => store.update({finish: i})}>{name}</button>)}
    </div>
    <Row store={store} id="grain" icon="grain" label="乳胶微纹理" />
    <Row store={store} id="translucent" icon="opacity" label="头套半透明" controls="opacityPanel" />
    <div id="opacityPanel" hidden={!options.translucent}>
      <label for="opacity">不透明度</label><output for="opacity">{options.opacity}%</output>
      <input id="opacity" type="range" min="5" max="95" step="5" value={options.opacity}
        aria-valuetext={options.opacity + '%'} onInput={e => store.update({opacity: e.currentTarget.valueAsNumber})} />
    </div>
  </Panel>
}

function Accessories({store}: Props) {
  const {eyeMesh, gaze} = store.options.value
  return <Panel store={store} id="accessories" label="配件" icon="accessories">
    <PatchSwitch store={store} id="zipper" />
    <Row store={store} id="eyeMesh" icon="insert" label="异色瞳眼片" controls="eyeMeshInfo" />
    <div id="eyeMeshInfo" hidden={!eyeMesh}>
      <div id="gazes" role="group" aria-label="眼神" data-prints={store.assets.prints.url}>
        {(Object.keys(gazes) as Gaze[]).map(key =>
          <button key={key} data-gaze={key} {...pressed(gaze === key)}
            disabled={!store.hasPrints.value && key !== 'original'}
            onClick={() => store.update({gaze: key, mask: true})}>{gazes[key]}</button>)}
      </div>
      <p id="printError" role="status" hidden={store.hasPrints.value}>其他印花加载失败，刷新页面可重试</p>
    </div>
    <p id="eyeMeshError" role="status" hidden={store.eyeState.value !== 'error'}>眼片加载失败，请重试</p>
    <Row store={store} id="eyePaint" icon="paint" label="头模眼周彩绘" />
  </Panel>
}

export function Toolbar({store}: Props) {
  return <footer hidden={store.phase.value === 'idle'}>
    <div class="hint"><Icon name="mouse" />拖动旋转<span>·</span>滚轮缩放</div>
    <nav id="dock" aria-label="模型工具" inert={store.phase.value !== 'ready'}>
      <Panel store={store} id="views" label="视角" icon="cube">
        <div id="presets">
          {presets.map(([id, label]) => <button key={id} data-view={id}
            {...pressed(store.activeView.value === id)} onClick={() => store.preset(id)}>{label}</button>)}
        </div>
        <Zoom store={store} />
      </Panel>
      <Panel store={store} id="display" label="显示" icon="layers">
        <Row store={store} id="mask" icon="hood" label="显示头套" />
        <Row store={store} id="head" icon="head" label="显示头模" />
        <PatchSwitch store={store} id="noEars" />
        <Row store={store} id="mesh" icon="mesh" label="网格线框" />
      </Panel>
      <Material store={store} />
      <Accessories store={store} />
      <div class="divider" />
      <button id="spin" data-icon="spin" {...pressed(store.spin.value)} title="自动旋转"
        onClick={() => store.rotate(!store.spin.peek())}><Icon name="spin" />旋转</button>
      <button id="reset" data-icon="reset" title="重置视角" onClick={() => store.preset('front')}>
        <Icon name="reset" />重置
      </button>
    </nav>
    <Zoom store={store} outside />
  </footer>
}
