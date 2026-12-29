// Full integration against the built site. No physical camera or microphone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { PNG } from 'pngjs'
import { motionPage, site, standalone } from './motion-page.mjs'

const husky = 'S18-Live-1.0.vrm'
const renderer = '**/mocap.js*'
const avatars = requests => requests.filter(p => p.endsWith('.vrm')).map(p => p.split('/').pop())
const packages = requests => requests.filter(p => /\/Live-.*\.bin$/.test(p)).map(p => p.split('/').pop()).sort()

// Pause just the first transfer, so a duplicate request cannot hide behind it.
async function hold(page, pattern) {
  const pending = Promise.withResolvers()
  // Keep interception active until teardown, including while other routes are added.
  let held = false
  await page.route(pattern, route => {
    if (held) return route.continue()
    held = true
    pending.resolve(route)
  })
  return pending
}

async function checkDownload(page, filename, pending) {
  const saved = page.waitForEvent('download')
  await page.click('#downloadVRM')
  if (pending) {
    assert.ok(await page.isDisabled('#downloadVRM'))
    assert.equal(await page.getAttribute('#downloadVRM', 'aria-busy'), 'true')
    await (await pending.promise).continue()
  }
  const file = await saved
  assert.equal(file.suggestedFilename(), filename)
  const bytes = readFileSync(await file.path())
  assert.ok(bytes.equals(readFileSync('live/' + filename)), 'wrong VRM content for ' + filename)
}

test('loading releases the hood GPU and shares verified downloads after preview failure', {timeout:150000}, async t => {
  const {page, requests} = await motionPage(t)
  await page.addInitScript(() => {
    // Only the hood owns a device in the page. The live preview runs in a worker.
    window.hood = {destroyed:0, submits:0}
    const destroy = GPUDevice.prototype.destroy, submit = GPUQueue.prototype.submit
    GPUDevice.prototype.destroy = function() { window.hood.destroyed++; return destroy.call(this) }
    GPUQueue.prototype.submit = function(buffers) { window.hood.submits++; return submit.call(this, buffers) }
  })
  const url = new URL('?view=45&gaze=keen', site).href
  await page.goto(url)
  assert.equal(requests.some(p => /\.glb$|chunks\//.test(p)), false)
  await page.click('#loadModel')
  await page.locator('#wait').waitFor({state:'hidden', timeout:90000})
  const hoodFiles = () => requests.filter(p => p.endsWith('.glb'))
  const loaded = hoodFiles()
  assert.ok(loaded.length && await page.evaluate(() => window.hood.submits > 0))
  assert.equal(requests.some(p => /studio\.js|mocap|Live-.*\.bin|\.vrm/.test(p)), false)

  const avatar = await hold(page, '**/' + husky + '*')
  await page.route(renderer, r => r.abort())
  await page.click('#liveOpen')
  await page.tap('[data-avatar=husky]')
  await page.waitForSelector('#liveRetry')
  const released = await page.evaluate(() => window.hood)
  assert.equal(released.destroyed, 1)
  assert.equal(await page.locator('#surface canvas').count(), 0)
  await page.click('#avatarToggle')
  await checkDownload(page, husky, avatar)
  await page.click('#closeAvatars')
  assert.deepEqual(await page.evaluate(() => window.hood), released)
  await page.click('#stageBack')
  await page.click('#liveHome')
  await page.waitForFunction(n => window.hood.submits > n, released.submits)
  assert.equal(page.url(), url)
  for (const selector of ['[data-view="45"]', '[data-gaze="keen"]']) {
    assert.equal(await page.getAttribute(selector, 'aria-pressed'), 'true')
  }
  await page.route('**/*.vrm*', r => r.abort())
  await page.goto(standalone+'?avatar=husky')
  await page.waitForSelector('#liveRetry')
  await page.click('#avatarToggle')
  await checkDownload(page, husky)
  assert.deepEqual(avatars(requests), [husky])
  assert.deepEqual(hoodFiles(), loaded)
})

async function camera(t, {answers = [], photo} = {}) {
  const {page, requests} = await motionPage(t)
  await page.addInitScript(({answers, src}) => {
    window.calls = []
    window.tracks = []
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const image = new Image()
    if (src) image.src = 'data:image/jpeg;base64,' + src
    navigator.mediaDevices.getUserMedia = async options => {
      window.calls.push(options.audio)
      const answer = answers.shift()
      if (answer === 'deny') throw new DOMException('denied', 'NotAllowedError')
      if (answer === 'pending') return new Promise(resolve => {
        window.grant = () => resolve(window.late = canvas.captureStream(10))
      })
      if (src) await image.decode()
      canvas.width = image.width || 640
      canvas.height = image.height || 480
      const draw = () => src ? ctx.drawImage(image, 0, 0) : ctx.fillRect(0, 0, 640, 480)
      const stream = window.camera = canvas.captureStream(10)
      window.tracks.push(...stream.getTracks())
      draw()
      const timer = setInterval(() => stream.active ? draw() : clearInterval(timer), 100)
      return stream
    }
  }, {answers, src:photo && readFileSync(photo).toString('base64')})
  const preview = await hold(page, renderer)
  const avatar = await hold(page, '**/' + husky + '*')
  await page.goto(site)
  await page.click('#liveOpen')
  await page.tap('[data-avatar=husky]')
  await Promise.all([preview.promise, avatar.promise])
  assert.deepEqual(await page.evaluate(() => window.calls), [])
  return {page, requests, preview, avatar}
}

async function checkCameraStopped(page) {
  assert.ok(await page.evaluate(() => window.tracks.length && window.tracks.every(t => t.readyState === 'ended')),
    'camera track still live after release')
}

test('camera denial, cancellation, failed preview and exit release every stream', {timeout:60000}, async t => {
  const {page, requests, preview} = await camera(t, {answers:['deny', 'pending']})
  await page.route('**/Live-*.bin*', () => {})
  await page.click('#prefs')
  await page.click('#modelsOpen')
  await page.selectOption('#faceModel', 'mediapipe')
  await page.click('#panelClose')
  await page.click('#cam')
  await page.locator('#msg').filter({hasText:'摄像头权限'}).waitFor()
  await page.click('#cam')
  await page.getByRole('button', {name:'取消开启', exact:true}).click()
  assert.deepEqual(packages(requests), [])
  await page.click('#cam')
  await page.waitForSelector('.studio[data-camera=setup]')
  await page.evaluate(() => window.grant())
  await page.waitForFunction(() => !window.late.active)
  assert.ok(await page.evaluate(() => window.camera.active))
  await (await preview.promise).abort()
  await page.waitForSelector('#liveRetry')
  await checkCameraStopped(page)
  assert.ok(await page.isDisabled('#cam'))

  const retry = await hold(page, renderer)
  await page.click('#liveRetry')
  await retry.promise
  assert.deepEqual(await page.evaluate(() => window.calls), [false, false, false])
  await page.click('#cam')
  await page.waitForSelector('.studio[data-camera=setup]')
  await page.click('#stageBack')
  await page.click('#liveHome')
  await checkCameraStopped(page)
  assert.deepEqual(await page.evaluate(() => window.calls), [false, false, false, false])
})

test('trackers start in parallel and fall back without reopening the camera', {timeout:90000}, async t => {
  const {page, requests} = await camera(t)
  const base = await hold(page, '**/Live-Tracking.bin*')
  const weights = Promise.withResolvers(), offline = Promise.withResolvers()
  // Delay external GLR weights, then simulate a network failure. No external requests leave Chromium.
  await page.context().route(/^https:\/\/(huggingface\.co|cdn\.jsdelivr\.net)\//, async route => {
    if (route.request().url().endsWith('/model.tflite')) weights.resolve()
    await offline.promise
    await route.fulfill({status:503, headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await page.click('#prefs')
  await page.click('#modelsOpen')
  await page.selectOption('#bodyModel', 'lite')
  await page.click('#panelClose')
  assert.deepEqual(packages(requests), [])
  await page.click('#cam')
  await Promise.all([base.promise, weights.promise])
  await (await base.promise).continue()
  await page.waitForSelector('.studio[data-inference=WebGPU][data-body-model=lite][data-phase=loading]')
  assert.deepEqual(packages(requests), ['Live-GLR.bin', 'Live-Lite.bin', 'Live-Tracking.bin'])
  offline.resolve()
  await page.click('#prefs')
  await page.click('#modelsOpen')
  await page.locator('#faceStatus').filter({hasText:'可切换到 MediaPipe'}).waitFor()
  assert.equal(await page.getAttribute('.studio', 'data-face-model'), null)
  await page.selectOption('#faceModel', 'mediapipe')
  await page.waitForSelector('.studio[data-face-model=mediapipe]')
  await page.route('**/Live-HMR.bin*', r => r.fulfill({status:404}))
  await page.selectOption('#bodyModel', 'hmr')
  await page.locator('#bodyStatus').filter({hasText:'已用 Pose Lite'}).waitFor()
  assert.equal(await page.inputValue('#bodyModel'), 'lite')
  assert.equal(await page.getAttribute('.studio', 'data-body-model'), 'lite')
  assert.deepEqual(await page.evaluate(() => window.calls), [false])
  assert.ok(await page.evaluate(() => window.camera.active))
  await page.click('#panelClose')
  await page.click('#cam')
  await checkCameraStopped(page)
})

test('camera hands off one stream to WebGPU, survives VRM import and restarts from cache', {timeout:300000}, async t => {
  const photo = process.env.HAND_FIXTURE
  const {page, requests, preview, avatar} = await camera(t, {photo})
  const waitForFrames = () => page.locator('#fps').filter({hasText:/画面 [\d.]+ · 面捕 [\d.]+ fps/})
    .waitFor({state:'attached', timeout:90000})
  const sameStream = () => page.locator('#input').evaluate(el =>
    el.srcObject === window.camera && window.camera.active && !el.paused && el.videoWidth > 0)
  await page.click('#prefs')
  await page.check('#faceOnly')
  await page.click('#modelsOpen')
  await page.selectOption('#faceModel', 'mediapipe')
  await page.click('#panelClose')
  await page.click('#cam')
  await page.waitForSelector('.studio[data-inference=WebGPU][data-face-model=mediapipe][data-phase=loading]')
  assert.equal(await page.isVisible('#input'), false)
  await page.click('#mode')
  await page.click('#self')
  assert.ok(await sameStream())
  assert.ok(await page.isVisible('#input'))
  assert.deepEqual(packages(requests), ['Live-Face.bin', 'Live-Tracking.bin'])
  await page.click('#prefs')
  await page.uncheck('#faceOnly')
  await page.check('#hands')
  await page.click('#panelClose')

  const worker = page.waitForEvent('worker', w => w.url().includes('/mocap.js'))
  await (await avatar.promise).continue()
  await (await preview.promise).continue()
  const rendererWorker = await worker
  await page.locator('.studio[data-phase=ready][data-camera=tracking]').waitFor({timeout:60000})
  assert.equal(await page.getAttribute('.studio', 'data-renderer'), 'WebGPU')
  assert.equal(await page.getAttribute('.studio', 'data-render-thread'), 'worker')
  assert.ok(await sameStream())
  await waitForFrames()
  await page.waitForSelector('.studio[data-body-model=full]')
  await page.click('#mode')
  assert.ok(await page.locator('#input').evaluate(v => v.classList.contains('off')))
  await page.click('#moreStats')
  await page.locator('#handLine').waitFor({timeout:90000})
  if (photo) await page.getByText('1 只手', {exact:true}).waitFor({timeout:60000})
  await page.click('#gestureToggle')
  assert.ok(await page.isVisible('[data-base-motion=live]'))
  assert.equal(await page.isVisible('[data-base-motion=demo]'), false)
  await page.click('#mode')
  await page.click('#monitorCalibrate')

  await page.click('#avatarToggle')
  await page.setInputFiles('#vrmFile', {name:'invalid.vrm', buffer:Buffer.from('not VRM'), mimeType:'application/octet-stream'})
  await page.getByText(/已保留当前角色/).waitFor()
  assert.equal(await page.getAttribute('.studio', 'data-breed'), 'husky')
  await page.setInputFiles('#vrmFile', process.env.VRM_FIXTURE || 'live/S18-Live.vrm')
  await page.waitForSelector('.studio[data-breed=local] #restore:enabled', {state:'attached', timeout:90000})
  if (!process.env.VRM_FIXTURE) assert.equal(await page.innerText('#modelVersion'), 'VRM 0.x')
  assert.ok(await sameStream())
  await page.click('#avatarToggle')
  await page.click('#restore')
  await page.waitForSelector('.studio[data-breed=husky]', {timeout:90000})
  assert.equal(await page.innerText('#modelVersion'), 'VRM 1.0')
  assert.ok(await sameStream())
  assert.deepEqual(await page.evaluate(() => window.calls), [false])
  await page.click('#cam')
  await checkCameraStopped(page)

  // Playwright routing disables HTTP cache. Both workers must restart from Cache Storage.
  await page.click('#cam')
  await waitForFrames()
  await page.waitForSelector('#handLine:not([hidden])', {state:'attached'})
  assert.deepEqual(packages(requests), ['Live-Face.bin', 'Live-Full.bin', 'Live-Hands.bin', 'Live-Tracking.bin'])
  assert.deepEqual(await page.evaluate(() => window.calls), [false, false])
  const closed = rendererWorker.waitForEvent('close')
  await page.click('#stageBack')
  await page.click('#liveHome')
  await closed
  await checkCameraStopped(page)
  assert.equal(requests.some(p => p.endsWith('.glb')), false)
})

// Check the actual shader. A mirrored shadow map passes the expression-weight tests.
test('each iris responds to its own eyelid and moves into shade on upward gaze', {timeout:180000}, async t => {
  const {page} = await motionPage(t, {isMobile:false, hasTouch:false, viewport:{width:768, height:270}})
  const url = new URL('eye-test', site).href
  await page.route(url, r => r.fulfill({contentType:'text/html', body:'<body style="margin:0"><canvas></canvas>'}))
  await page.goto(url)
  const entry = readdirSync('docs/chunks').find(f => /^render-stage-.*\.js$/.test(f))
  await page.evaluate(async entry => {
    const {createStage} = await import('./docs/chunks/' + entry)
    const stage = await createStage(document.querySelector('canvas'), 390, new AbortController().signal, console.error)
    await stage.load(await (await fetch('./live/S18-Live-1.0.vrm')).blob())
    window.drawEyes = expressions => stage.draw({
      width:768, height:270, ratio:1, position:[0, 1.690, 2.045], rotation:[0, 0, 0, 1],
      fov:2.1, enhanced:true, shadow:false,
      motion:{
        head:{pitch:0, yaw:0, roll:0, expressions:{aa:0, ih:0, ou:0, ee:0, oh:0, ...expressions}},
        lean:0, sy:0, sp:0, follow:0, legs:Array(2).fill({hip:0, knee:0, ankle:0, open:0}),
        arms:[], hands:{}, now:1, dt:1/30, ease:.3
      }
    }).then(() => {})
  }, entry)

  // The fixed camera crops the lower iris rings, avoiding pupils and reflections.
  // A full upward gaze shifts the sample by 14 pixels in this projection.
  async function frame(expressions = {}, shift = 0) {
    await page.evaluate(values => window.drawEyes(values), expressions)
    const {width, data} = PNG.sync.read(await page.screenshot())
    return [216, 551].map(cx => {
      const luma = []
      for (let y = 0; y < 34; y++) for (let x = -34; x <= 34; x++) {
        const r = Math.hypot(x, y)
        if (r <= 25 || r >= 34) continue
        const i = ((137 + shift + y) * width + cx + x) * 4
        luma.push(.2126*data[i] + .7152*data[i+1] + .0722*data[i+2])
      }
      return luma.sort((a, b) => a - b)[Math.floor(luma.length / 2)]
    })
  }
  const open = await frame()
  assert.ok(open[1] > open[0] && open[0] > 0)
  for (const [blink, eye] of [['blinkLeft', 1], ['blinkRight', 0]]) {
    const closed = await frame({[blink]:1})
    const change = closed.map((v, i) => Math.abs(v / open[i] - 1))
    assert.ok(change[eye] > .06 && change[1-eye] < .025, blink + ' must affect only its own eye')
  }
  const up = await frame({lookUp:1}, -14)
  assert.ok(up[1] < open[1] * .96, 'the raised iris must move into the shadow of the upper lid')
})

for (const [breed, filename, harness] of [
  ['husky2', 'S18-Husky2-1.0.vrm', true],
  ['shiba', 'S18-Shiba-1.0.vrm', true],
  ['tiger', 'S18-Tiger-1.0.vrm', false],
  ['graydog', 'GrayDog-1.0.vrm', false]
]) {
  test(breed + ' updates its portrait, accessories and cached download on selection',
    {timeout:breed === 'tiger' ? 240000 : 180000}, async t => {
      const {page, requests} = await motionPage(t)
      page.setDefaultTimeout(breed === 'tiger' ? 90000 : 60000)
      await page.goto(site)
      await page.tap('#liveOpen')
      await page.tap('[data-avatar=husky]')
      await page.waitForSelector('.studio[data-phase=ready]')
      await page.tap('#gestureToggle')
      await page.tap('[data-base-motion=stand]')
      await page.tap('#accessoryToggle')
      await page.tap('#harness')
      assert.equal(await page.getAttribute('#harness', 'aria-pressed'), 'true')
      await page.tap('#avatarToggle')
      assert.deepEqual(avatars(requests), [husky])
      const portrait = await page.locator('#portrait').elementHandle()
      const original = await portrait.evaluate(canvas => canvas.toDataURL())
      const transfer = await hold(page, '**/' + filename + '*')
      await page.tap('#' + breed)
      const route = await transfer.promise
      assert.equal(await page.getAttribute('#' + breed, 'aria-busy'), 'true')
      assert.equal(await page.getAttribute('#restore', 'aria-pressed'), 'true')
      await page.tap('#closeAvatars')
      assert.equal(await page.getAttribute('#avatarToggle', 'aria-busy'), 'true')
      await route.continue()
      await page.waitForSelector('.studio[data-breed=' + breed + ']')
      assert.equal(await page.getAttribute('#avatarToggle', 'aria-busy'), null)
      await page.waitForFunction(({canvas, original}) => {
        const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
        return data.some((v,i) => i%4 === 3 && v) && canvas.toDataURL() !== original
      }, {canvas:portrait, original})
      assert.equal(await page.getAttribute('#' + breed, 'aria-pressed'), 'true')
      assert.equal(await page.getAttribute('button[data-gesture=tabletop]', 'hidden'), null)
      assert.equal(await page.isEnabled('#harness'), harness)
      assert.equal(await page.getAttribute('#harness', 'aria-pressed'), String(harness))
      await page.tap('#avatarToggle')
      await checkDownload(page, filename)
      await page.tap('#restore')
      await page.waitForSelector('.studio[data-breed=husky]')
      assert.ok(await page.isEnabled('#harness'))
      assert.deepEqual(avatars(requests), [husky, filename])
      assert.ok(await page.evaluate(async url => {
        const cache = await caches.open('husky-motion-v1')
        return !!await cache.match(url)
      }, route.request().url()), 'missing cached ' + filename)
    })
}

test('preview retry keeps settings and actions restore the previous framing', {timeout:150000}, async t => {
  const {page, requests} = await motionPage(t)
  await page.route(renderer, r => r.abort(), {times:1})
  await page.goto(standalone)
  await page.tap('[data-avatar=husky]')
  await page.waitForSelector('#liveRetry')
  await page.tap('#prefs')
  await page.tap('#motionTab')
  await page.uncheck('#enhanced')
  await page.tap('#panelClose')
  await page.tap('#liveRetry')
  await page.locator('.studio[data-phase=ready]').waitFor({timeout:60000})
  assert.equal(await page.isChecked('#enhanced'), false)
  assert.deepEqual(avatars(requests), [husky])
  await page.tap('#zoomToggle')
  await page.tap('#clean')
  await page.keyboard.press('Escape')
  assert.ok(await page.isVisible('#zoomToggle'))
  await page.tap('#zoomToggle')
  await page.tap('#clean')
  await page.tap('#cleanStart')
  await page.waitForSelector('.studio.hide')
  await page.touchscreen.tap(170,250)
  assert.equal(await page.isVisible('#zoomToggle'), false)
  await page.keyboard.press('Escape')
  assert.ok(await page.isVisible('#zoomToggle'))
  await page.tap('#accessoryToggle')
  await page.tap('[data-hat=santa]')
  assert.equal(await page.getAttribute('[data-hat=santa]', 'aria-pressed'), 'true')
  await page.tap('#gestureToggle')
  await page.tap('[data-base-motion=stand]')
  const pose = page.locator('button[data-gesture=tabletop]')
  await page.tap('#gestureToggle')
  await pose.tap()
  await page.waitForSelector('.studio[data-gesture=tabletop] [data-shot="1"][aria-pressed=true]', {state:'attached'})
  await page.tap('#gestureToggle')
  await page.tap('[data-base-motion=stand]')
  await page.waitForSelector('.studio:not([data-gesture]) [data-shot="0"][aria-pressed=true]', {state:'attached'})
  assert.equal(await page.getAttribute('[data-base-motion=stand]', 'aria-pressed'), 'true')
})
