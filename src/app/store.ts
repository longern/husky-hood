import {signal} from '@preact/signals'
import {parseOptions, toggle, type Options, type Switch, type View} from './options.ts'
import type {Asset, Assets} from './assets.ts'

export type Patch = 'noEars' | 'zipper'
export type Panel = 'views' | 'material' | 'display' | 'accessories' | 'downloads'
export type Scene = {
  setShell: (noEars: boolean, zipper: boolean) => Promise<void>
  loadEyes: () => Promise<boolean>
  apply: (options: Options) => Asset | null
  preset: (name: View) => void
  zoom: (direction: number) => void
  rotate: (on: boolean) => void
}

// One store per mounted viewer. No Three objects or camera frames enter component state.
export function createStore(assets: Assets) {
  const options = signal(parseOptions().options)
  const status = signal('初始化')
  const phase = signal<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const activeView = signal<View | null>('front')
  const spin = signal(false)
  const zoom = signal(100)
  const hasGrain = signal(true)
  const hasPrints = signal(true)
  const eyeFile = signal(assets.eyes)
  const eyeState = signal<'idle' | 'loading' | 'error'>('idle')
  const pendingPatch = signal<Patch | null>(null)
  const patchError = signal<Patch | null>(null)
  const panel = signal<Panel | null>(null)
  const motion = signal(false)
  let scene: Scene | undefined

  function update(changes: Partial<Options>) {
    const next = {...options.peek(), ...changes}
    const file = scene?.apply(next)
    if (file) eyeFile.value = file
    options.value = next
  }
  function preset(view: View) {
    spin.value = false
    activeView.value = view
    scene?.rotate(false)
    scene?.preset(view)
  }
  function rotate(on: boolean) {
    if (on) activeView.value = null
    spin.value = on
    scene?.rotate(on)
  }

  // Apply patches and the eye print only once loaded. A failed request must not
  // change the previous geometry or overwrite unrelated edits made in flight.
  async function patch(key: Patch, reveal = true) {
    const current = scene
    if (!current || pendingPatch.peek()) return
    const next = {...options.peek(), [key]: !options.peek()[key]}
    pendingPatch.value = key
    patchError.value = null
    try {
      await current.setShell(next.noEars, next.zipper)
      if (current === scene) update({[key]: next[key], ...reveal && {mask: true}})
    } catch (error) {
      if (current === scene) {
        patchError.value = key
        console.warn('Preview unavailable', error)
      }
    } finally {
      if (current === scene) pendingPatch.value = null
    }
  }
  async function eyes(reveal = true) {
    const current = scene
    if (!current || eyeState.peek() === 'loading') return
    if (options.peek().eyeMesh) return update({eyeMesh: false})
    if (reveal) update({mask: true})
    eyeState.value = 'loading'
    try {
      const prints = await current.loadEyes()
      if (current !== scene) return
      hasPrints.value = prints
      update({eyeMesh: true, ...!prints && {gaze: 'original'}})
      eyeState.value = 'idle'
    } catch (error) {
      if (current === scene) {
        eyeState.value = 'error'
        console.warn('Eye mesh unavailable', error)
      }
    }
  }

  async function connect(target: Scene, search?: string) {
    const initial = search === undefined
      ? {options: options.peek(), view: activeView.peek() ?? 'front'}
      : parseOptions(search)
    scene = target
    const requested = initial.options
    update({...requested, noEars: false, zipper: true, eyeMesh: false})
    preset(initial.view)
    if (!requested.zipper) await patch('zipper', false)
    if (scene === target && requested.noEars) await patch('noEars', false)
    if (scene === target && requested.eyeMesh) await eyes(false)
  }

  function disconnect() {
    scene = undefined
    eyeFile.value = assets.eyes
    eyeState.value = 'idle'
    pendingPatch.value = patchError.value = null
    phase.value = 'loading'
    panel.value = null
  }

  return {
    assets, options, phase, status, hasGrain, hasPrints, eyeFile, eyeState, patchError, pendingPatch,
    panel, motion, activeView, spin, zoom, preset, rotate, update, patch, eyes, connect, disconnect,
    toggle: (key: Switch) => update(toggle(options.peek(), key)),
    magnify: (direction: number) => scene?.zoom(direction)
  }
}
export type Store = ReturnType<typeof createStore>
