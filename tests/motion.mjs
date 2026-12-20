// Run against the built site. No physical camera or microphone is used.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

test('motion loads in stages and releases the camera on return', {timeout: 300000}, async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-unsafe-webgpu',
      '--enable-features=Vulkan', '--use-vulkan=swiftshader']
  })
  try {
    const page = await browser.newPage({viewport:{width:390, height:844}, isMobile:true, hasTouch:true})
    page.setDefaultTimeout(70000)
    const requests = []
    const errors = []
    page.on('request', r => requests.push(new URL(r.url()).pathname))
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', message => {
      if (message.type() === 'error' && /WebGPU|Shader Error|WGSL|GPUValidationError/.test(message.text())) {
        errors.push(message.text())
      }
    })
    await page.addInitScript(() => {
      const create = GPUDevice.prototype.createShaderModule
      GPUDevice.prototype.createShaderModule = function(options) {
        if (options.code.includes('morphTargetInfluences') || options.code.includes('texture_2d_array')) {
          window.skinShaderSeen = true
        }
        return create.call(this, options)
      }
      window.cameraRequests = 0
      navigator.mediaDevices.getUserMedia = async options => {
        window.cameraRequests++
        window.audio = options.audio
        throw new DOMException('Test permission denial', 'NotAllowedError')
      }
    })
    const url = new URL('?view=45&gaze=keen', process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.goto(url.href)
    await page.locator('#wait').waitFor({state:'hidden',timeout:90000})
    assert.equal(requests.some(path => /mocap|Live-(Tracking|Hands|HMR)|\.vrm|\/live\//.test(path)), false)

    // A one-off network failure must offer an in-page retry.
    await page.route('**/mocap.js*', route => route.abort(), {times:1})
    await page.click('#liveOpen')
    await page.click('#liveRetry')
    await page.waitForSelector('#cam:enabled')
    assert.equal(await page.getAttribute('.studio','data-renderer'), 'WebGPU')
    await page.waitForFunction(() => window.skinShaderSeen)
    assert.equal(page.url(), url.href)
    assert.equal(await page.evaluate(() => window.cameraRequests), 0)
    // The failed module request can cancel a parallel VRM request before the retry.
    const avatars = requests.filter(path => path.endsWith('.vrm'))
    assert.deepEqual([...new Set(avatars)], ['/live/S18-Live-1.0.vrm'])
    assert.equal(await page.innerText('.studio .brand b'), 'S18 动捕')
    // The production player and viewer must reuse a single Three.js module.
    const engineRequests = requests.filter(path => /\/chunks\/three-.*\.js$/.test(path))
    assert.equal(engineRequests.length, 1)
    await page.click('#prefs')
    assert.equal(await page.innerText('#modelVersion'), 'VRM 1.0')
    assert.equal(await page.isChecked('#enhanced'), true)
    const saved = page.waitForEvent('download')
    await page.click('#downloadVRM')
    const downloadVRM = await saved
    assert.equal(downloadVRM.suggestedFilename(),'S18-Live-1.0.vrm')
    assert.ok(readFileSync(await downloadVRM.path()).equals(readFileSync(new URL('../live/S18-Live-1.0.vrm',import.meta.url))))
    await page.uncheck('#enhanced')
    assert.match(await page.innerText('#driveInfo'), /基础绑定/)
    await page.check('#enhanced')
    await page.setInputFiles('#vrmFile',{name:'invalid.vrm',mimeType:'application/octet-stream',buffer:Buffer.from('not VRM')})
    await page.getByText(/已保留当前角色/).waitFor()
    assert.equal(await page.innerText('#modelName'), 'S18 Husky • Live')
    await page.click('#clean')
    await page.waitForSelector('#liveHost[data-clean]', {state:'attached'})
    await page.keyboard.press('Escape')
    await page.waitForSelector('#liveHost:not([data-clean])', {state:'attached'})
    assert.equal(await page.isVisible('#liveDialog'), true)
    const handLoads = () => requests.filter(path => path.endsWith('Live-Hands.bin')).length
    assert.equal(await page.isChecked('#hands'), false)
    await page.click('#prefs')
    const hmrLoads = () => requests.filter(path => path.endsWith('Live-HMR.bin')).length
    assert.equal(await page.inputValue('#bodyModel'), 'lite')
    await page.selectOption('#bodyModel','hmr')
    await page.check('#hands')
    assert.equal(hmrLoads(), 0)
    assert.equal(handLoads(), 0)
    await page.click('#cam')
    await page.waitForSelector('#cam:enabled')
    assert.match(await page.innerText('#msg'), /摄像头权限/)
    assert.equal(requests.some(path => path.endsWith('Live-Tracking.bin')), false)

    assert.equal(handLoads(), 0)
    assert.equal(hmrLoads(), 0)
    await page.selectOption('#bodyModel','lite')
    await page.uncheck('#hands')
    // Run the actual WebGPU graphs in both workers. Optionally use a known
    // single-hand fixture instead of an empty synthetic camera frame.
    const photo = process.env.HAND_FIXTURE
    await page.evaluate(async src => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const image = new Image()
      if (src) {
        image.src = 'data:image/jpeg;base64,' + src
        await image.decode()
        canvas.width = image.width
        canvas.height = image.height
      }
      const draw = () => src ? ctx.drawImage(image,0,0) : ctx.fillRect(0,0,300,150)
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = window.testStream = canvas.captureStream(10)
        draw()
        window.timer = setInterval(draw,100)
        return stream
      }
    }, photo ? readFileSync(photo).toString('base64') : null)
    await page.click('#cam')
    await page.waitForFunction(() => document.querySelector('#liveHost').shadowRoot.querySelector('#fps').textContent,{},{timeout:90000})
    assert.equal(handLoads(), 0)
    assert.equal(hmrLoads(), 0)
    // A cancelled model download cannot change the live camera or revive
    // its worker. A failed download must leave the base path usable.
    let queued
    const downloading = new Promise(resolve => {queued = resolve})
    await page.route('**/Live-HMR.bin*', r => queued(r), {times:1})
    await page.selectOption('#bodyModel','hmr')
    const download = await downloading
    await page.selectOption('#bodyModel','lite')
    await download.abort()
    const missing = []
    await page.route('**/Live-HMR.bin*', r => {
      missing.push(new URL(r.request().url()))
      return r.fulfill({status:404, body:'Not Found'})
    }, {times:2})
    await page.selectOption('#bodyModel','hmr')
    await page.getByText(/已用原版/).waitFor()
    assert.equal(missing.length, 2)
    assert.equal(missing[1].searchParams.get('retry'), '1')
    assert.equal(missing[1].searchParams.get('v'), missing[0].searchParams.get('v'))
    assert.equal(await page.inputValue('#bodyModel'), 'lite')
    assert.equal(await page.getAttribute('.studio','data-body-model'), 'lite')
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'live')
    assert.equal(await page.evaluate(() => window.cameraRequests), 1)
    await page.check('#hands')
    await page.locator('#handLine').waitFor({timeout:90000})
    assert.equal(await page.getAttribute('.studio','data-inference'), 'WebGPU')
    assert.equal(handLoads(), 1)
    if (photo) await page.getByText('1 只手',{exact:true}).waitFor({timeout:60000})
    await page.uncheck('#hands')
    assert.equal(await page.isVisible('#handLine'), false)
    // Swap through both shipped formats with an active inference worker.
    const vrmPath = process.env.VRM_FIXTURE || 'live/S18-Live.vrm'
    const streamCount = () => page.evaluate(() => window.testStream.getTracks().filter(t=>t.readyState==='live').length)
    const loads = requests.filter(p=>p.endsWith('Live-Tracking.bin')).length
    await page.setInputFiles('#vrmFile',vrmPath)
    await page.locator('#restore:visible:enabled').waitFor()
    if (!process.env.VRM_FIXTURE) assert.equal(await page.innerText('#modelVersion'), 'VRM 0.x')
    assert.equal(await streamCount(), 1)
    await page.click('#restore')
    await page.locator('#restore').waitFor({state:'hidden'})
    assert.equal(await page.innerText('#modelVersion'), 'VRM 1.0')
    assert.equal(await page.isChecked('#enhanced'), true)
    assert.equal(requests.filter(p=>p.endsWith('Live-Tracking.bin')).length, loads)
    assert.equal(await streamCount(), 1)
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'live')
    await page.click('#cam')
    await page.evaluate(() => clearInterval(window.timer))
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'ended')

    // Hold the tracking download in flight while the user leaves the player.
    let requested
    const pending = new Promise(resolve => {requested = resolve})
    await page.route('**/Live-Tracking.bin*', route => requested(route))
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async options => {
        window.audio = options.audio
        const canvas = document.createElement('canvas')
        window.testStream = canvas.captureStream(5)
        canvas.getContext('2d').fillRect(0, 0, 80, 80)
        return window.testStream
      }
    })
    await page.click('#cam')
    const route = await pending
    assert.equal(await page.evaluate(() => window.audio), false)
    await page.click('#liveHome')
    await route.abort()
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'ended')
    assert.equal(await page.locator('#liveDialog').isVisible(), false)
    assert.equal(await page.getAttribute('[data-view="45"]', 'aria-pressed'), 'true')
    assert.equal(await page.getAttribute('[data-gaze="keen"]', 'aria-pressed'), 'true')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
