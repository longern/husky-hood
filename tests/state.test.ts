import test from 'node:test'
import assert from 'node:assert/strict'
import {parseOptions, toggle} from '../src/app/options.ts'
import {createStore, type Scene} from '../src/app/store.ts'
import type {Assets} from '../src/app/assets.ts'

const assets = {eyes: {name: 'eyes.glb', url: 'eyes.glb', size: '12 MB'}} as Assets
const scene: Scene = {
  setShell: async () => {}, loadEyes: async () => true, apply: () => null,
  preset() {}, rotate() {}, zoom() {}
}

test('S18 initial view, legacy bookmarks and invalid query values', () => {
  const initial = parseOptions()
  assert.equal(initial.options.gaze, 'original')
  assert.equal(initial.options.eyeMesh, true)
  assert.equal(parseOptions('?view=32').view, '32')
  assert.equal(parseOptions('?view=temple-other').options.finish, 2)
  assert.equal(parseOptions('?eyePaint=on').options.eyeMesh, false)
  assert.equal(parseOptions('?mask=off').options.eyeMesh, false)
  assert.equal(parseOptions('?eyeMesh=on&eyePaint=on').options.eyeMesh, true)
  assert.deepEqual(parseOptions('?view=constructor&gaze=__proto__&opacity=NaN'), initial)
  assert.deepEqual(parseOptions('?opacity=96'), initial)
  const {options} = parseOptions('?opacity=42&mask=off&zipper=off&ears=off&gaze=balanced')
  assert.equal(options.mask, true)
  assert.equal(options.opacity, 40)
  assert.equal(options.noEars, true)
  assert.equal(options.zipper, false)
  assert.equal(options.gaze, 'balanced')
})

test('at least one layer stays visible and effects reveal their targets', () => {
  let options = parseOptions().options
  for (const key of ['mask', 'head', 'mask', 'head'] as const) {
    options = toggle(options, key)
    assert.equal(options[key], false)
    assert.ok(options.mask || options.head)
  }
  assert.equal(toggle(options, 'eyePaint').head, true)
  assert.equal(toggle(options, 'translucent').head, true)
  assert.equal(toggle(toggle(options, 'mask'), 'translucent').mask, true)
})

test('async patches preserve subsequent edits, avoid double loads and ignore obsolete scenes', async () => {
  const store = createStore(assets)
  let loads = 0
  const pending = Promise.withResolvers<void>()
  await store.connect({...scene, setShell: () => { loads++; return pending.promise }}, '?eyeMesh=off')
  const request = store.patch('noEars')
  await store.patch('zipper')
  store.toggle('mesh')
  assert.equal(loads, 1)
  assert.equal(store.options.value.noEars, false)
  pending.resolve()
  await request
  assert.equal(store.options.value.noEars, true)
  assert.equal(store.options.value.mesh, true)
  const delayed = Promise.withResolvers<boolean>()
  await store.connect({...scene, loadEyes: () => delayed.promise}, '?eyeMesh=off')
  const eyes = store.eyes()
  store.disconnect()
  await store.connect(scene, '?eyeMesh=off')
  delayed.resolve(false)
  await eyes
  assert.equal(store.options.value.eyeMesh, false)
  assert.equal(store.hasPrints.value, true)
  assert.equal(store.eyeState.value, 'idle')
})

test('eye print fallback and rotation state are local to each viewer', async () => {
  const a = createStore(assets)
  const b = createStore(assets)
  await a.connect({...scene, loadEyes: async () => false}, '?view=top&gaze=soft')
  assert.equal(a.options.value.gaze, 'original')
  assert.equal(a.hasPrints.value, false)
  assert.equal(b.hasPrints.value, true)
  assert.equal(a.activeView.value, 'top')
  a.rotate(true)
  assert.equal(a.activeView.value, null)
  a.preset('side')
  assert.equal(a.spin.value, false)
  assert.equal(b.activeView.value, 'front')
})
