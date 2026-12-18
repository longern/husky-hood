import {useLayoutEffect, useRef} from 'preact/hooks'
import type {ComponentChildren} from 'preact'
import {Icon, type IconName} from './Icon'
import type {Store, Panel as PanelID} from '../app/store'

type Props = {
  store: Store
  id: PanelID
  label: string
  title?: string
  icon: IconName
  children: ComponentChildren
}

// Keep the panel immediately after its button in tab order, without a focus trap.
export function Panel({store, id, label, title, icon, children}: Props) {
  const tool = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const section = useRef<HTMLElement>(null)
  const open = store.panel.value === id
  const download = id === 'downloads'

  function close() {
    store.panel.value = null
    trigger.current?.focus({preventScroll: true})
  }
  useLayoutEffect(() => {
    if (!open) return
    section.current!.scrollTop = 0
    const dismiss = (e: Event) => {
      if (!tool.current?.contains(e.target as Node) && store.panel.peek() === id) store.panel.value = null
    }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return <div class="tool" ref={tool}>
    <button class="trigger" ref={trigger} id={download ? 'download' : undefined}
      data-icon={icon} aria-expanded={open} aria-controls={id}
      onClick={() => { store.panel.value = open ? null : id }}>
      <Icon name={icon} />{label}{download && <span><Icon name="chevron" /></span>}
    </button>
    <section class="panel glass" id={id} aria-label={download ? '下载资源' : label} ref={section}
      hidden={!open} onClick={event => {
        if ((event.target as Element).closest('a[download], [data-view]')) close()
      }}>
      <h2>{title || label}<button class="close" aria-label="关闭" onClick={close}><Icon name="close" /></button></h2>
      {children}
    </section>
  </div>
}
