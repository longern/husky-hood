import assert from 'node:assert/strict'
import { test } from 'node:test'
import { motionPage, site, standalone } from './motion-page.mjs'

// The controls must work even when the preview is unavailable.
async function controls(t, url, options) {
  const {page, requests} = await motionPage(t, {webgpu:false, ...options})
  const weights = /\.(?:glb|bin|tflite|onnx)$/
  const preview = /\/(?:mocap\.js|[^/]+\.vrm)$/
  const transfers = []
  await page.route(url => weights.test(url.pathname) || preview.test(url.pathname), route => route.abort())
  page.on('response', r => {
    if (preview.test(new URL(r.url()).pathname)) transfers.push(r.url())
  })
  t.after(() => {
    assert.deepEqual(requests.filter(path => weights.test(path)), [])
    assert.deepEqual(transfers, [])
  })
  await page.goto(url)
  if (url === site) await page.tap('#liveOpen')
  await page.waitForSelector('#liveRetry')
  return page
}

test('mobile settings persist and return keyboard focus on dismissal', async t => {
  const page = await controls(t, site, {viewport:{width:320, height:568}})
  const drawer = page.locator('#settingsDrawer')
  await page.tap('#prefs')
  assert.ok(await drawer.evaluate(el => el.matches(':modal')))
  await page.check('#faceOnly')
  assert.equal(await page.isVisible('#arms'), false)
  await page.uncheck('#faceOnly')
  assert.equal(await page.isChecked('#arms'), true)
  await page.tap('#modelsOpen')
  assert.equal(await page.inputValue('#faceModel'), 'gnm')
  assert.equal(await page.inputValue('#bodyModel'), 'full')
  await page.tap('[aria-describedby="faceTip"]')
  await page.waitForSelector('#faceTip')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#faceTip', {state:'hidden'})
  await page.selectOption('#faceModel', 'mediapipe')
  await page.tap('#modelsBack')
  await page.locator('#trackingTab').press('ArrowRight')
  const gain = await page.inputValue('#gain')
  await page.locator('#gain').press('ArrowRight')
  assert.notEqual(await page.inputValue('#gain'), gain)
  await page.tap('#sceneTab')
  await page.tap('[data-bg="dark"]')
  await page.tap('#panelClose')
  await drawer.waitFor({state:'hidden'})

  await page.locator('#prefs').press('Enter')
  await page.waitForSelector('#panelClose:focus-visible')
  assert.equal(await page.getAttribute('[data-bg="dark"]', 'aria-pressed'), 'true')
  await page.tap('#motionTab')
  await page.tap('#defaults')
  assert.equal(await page.inputValue('#gain'), gain)
  await page.tap('#trackingTab')
  assert.equal(await page.inputValue('#faceModel'), 'mediapipe')
  await page.keyboard.press('Escape')
  await drawer.waitFor({state:'hidden'})
  await page.waitForSelector('#prefs:focus-visible')
  await page.tap('#liveHome')
  await page.waitForSelector('#loadModel')
})

test('fullscreen keeps character downloads reachable in landscape and restores desktop settings', async t => {
  const page = await controls(t, site, {viewport:{width:568, height:320}})
  await page.tap('#zoomToggle')
  await page.tap('#fullscreen')
  await page.waitForSelector('.studio.expanded')
  assert.equal(await page.isVisible('#liveHome'), false)
  await page.tap('#avatarToggle')
  await page.locator('#downloadVRM').tap({trial:true})
  await page.tap('#avatarToggle')
  await page.tap('#zoomToggle')
  await page.tap('#fullscreen')
  await page.waitForSelector('#liveHome')

  await page.setViewportSize({width:1280, height:800})
  await page.waitForSelector('#panel')
  await page.click('#fullscreen')
  await page.waitForFunction(() => document.querySelector('#liveHost').shadowRoot.fullscreenElement)
  await page.waitForSelector('#panel', {state:'hidden'})
  await page.click('#fullscreen')
  await page.waitForSelector('#panel')
})

test('swipe opens settings, cancellation keeps them open and a downward swipe closes them', async t => {
  const page = await controls(t, standalone, {reducedMotion:'no-preference'})
  const input = await page.context().newCDPSession(page)
  const panel = page.locator('#panel')
  const swipe = async (from, to, end = 'touchEnd') => {
    const {x, y, width, height} = await page.locator(from).boundingBox()
    const touch = (type, at) => input.send('Input.dispatchTouchEvent', {
      type, touchPoints:at == null ? [] : [{x:x + width/2, y:at}]
    })
    await touch('touchStart', y + height/2)
    await touch('touchMove', to)
    await page.waitForSelector('#settingsDrawer[data-dragging]')
    await touch(end)
    await panel.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)))
  }
  const {height} = page.viewportSize()
  await swipe('#settingsEdge', height/2)
  await page.waitForSelector('#settingsDrawer[open] #grip')
  await swipe('#grip', height * .9, 'touchCancel')
  await page.locator('#faceOnly').tap({trial:true})
  await swipe('#grip', height * .9)
  await page.waitForSelector('#settingsDrawer', {state:'hidden'})
  assert.equal(await page.evaluate(() => document.activeElement.id), 'prefs')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.tap('#prefs')
  assert.equal(await panel.evaluate(el => el.getAnimations().length), 0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#settingsDrawer', {state:'hidden'})
})
