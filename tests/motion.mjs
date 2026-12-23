// Run against the built site. No physical camera or microphone is used.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

function openBrowser() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-unsafe-webgpu',
      '--enable-features=Vulkan', '--use-vulkan=swiftshader']
  })
}

test('motion loads in stages and releases the camera on return', {timeout: 300000}, async () => {
  const browser = await openBrowser()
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
      // Only the hood renderer owns a device in the page. The live avatar
      // and trackers use their own workers.
      window.hoodGPU = {destroyed:0,submits:0}
      const destroy = GPUDevice.prototype.destroy, submit = GPUQueue.prototype.submit
      GPUDevice.prototype.destroy = function() {
        window.hoodGPU.destroyed++
        return destroy.call(this)
      }
      GPUQueue.prototype.submit = function(buffers) {
        window.hoodGPU.submits++
        return submit.call(this,buffers)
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
    assert.equal(await page.isVisible('#loadModel'),true)
    assert.equal(requests.some(p=>/\.glb$|chunks\//.test(p)),false)
    await page.click('#loadModel')
    await page.locator('#wait').waitFor({state:'hidden',timeout:90000})
    assert.ok(await page.evaluate(()=>window.hoodGPU.submits>0))
    const loadedHood = requests.filter(p=>p.endsWith('.glb'))
    assert.equal(requests.some(path => /studio\.js|mocap|Live-(Tracking|Hands|HMR|GLR)|\.vrm|\/live\//.test(path)), false)

    // The settings are live while the VRM is still in flight, and a failed
    // renderer must not cancel the user's download or reset any controls.
    const loaderReady = page.waitForEvent('worker', w => w.url().includes('/avatar-worker-'))
    // A cached download and a preview retry must share the same Blob.
    // Flag large digest inputs and copies made in the page's realm.
    await page.evaluate(() => {
      window.avatarWork = []
      const digest = SubtleCrypto.prototype.digest
      SubtleCrypto.prototype.digest = function(algorithm, data) {
        if (data.byteLength > 8e6) window.avatarWork.push('digest')
        return digest.call(this, algorithm, data)
      }
      const slice = ArrayBuffer.prototype.slice
      ArrayBuffer.prototype.slice = function(...args) {
        if (this.byteLength > 8e6) window.avatarWork.push('slice')
        return slice.apply(this, args)
      }
    })
    const held = Promise.withResolvers()
    await page.route('**/S18-Live-1.0.vrm*', route => held.resolve(route), {times:1})
    await page.route('**/mocap.js*', route => route.abort(), {times:1})
    await page.click('#liveOpen')
    assert.equal(await page.locator('#surface canvas').count(),0)
    const released = await page.evaluate(()=>window.hoodGPU)
    assert.equal(released.destroyed,1)
    const loader = await loaderReady
    const loaderClosed = loader.waitForEvent('close')
    await page.waitForSelector('#liveRetry')
    assert.equal(await page.isEnabled('#cam'),false)
    await page.click('#prefs')
    assert.equal(await page.inputValue('#faceModel'),'gnm')
    assert.equal(await page.isVisible('#glrInfo'),true)
    assert.match(await page.innerText('#glrInfo'),/精简版 GNM/)
    await page.selectOption('#faceModel','glr')
    assert.equal(await page.isVisible('#glrInfo'),true)
    await page.click('#motionTab')
    await page.uncheck('#enhanced')
    await page.locator('#gain').press('ArrowRight')
    await page.click('#sceneTab')
    assert.deepEqual(await page.locator('[data-bg]').allTextContents(),['白棚','深色','绿幕'])
    assert.equal(await page.getAttribute('[data-bg=""]','aria-pressed'),'true')
    await page.click('[data-bg="dark"]')
    await page.check('#match')
    await page.click('#panelClose')
    const early = page.waitForEvent('download')
    await page.click('#avatarToggle')
    await page.click('#downloadVRM')
    assert.equal(await page.isDisabled('#downloadVRM'),true)
    await (await held.promise).continue()
    const file = await early
    await page.click('#avatarToggle')
    await loaderClosed
    assert.ok(readFileSync(await file.path()).equals(readFileSync('live/S18-Live-1.0.vrm')))
    assert.equal(await page.isVisible('#liveRetry'),true)
    // Watch the actual worker's shader creation, not the hood canvas.
    const workerReady = page.waitForEvent('worker', w => w.url().includes('/mocap.js'))
    await page.click('#liveRetry')
    const preview = await workerReady
    await preview.evaluate(() => {
      const create = GPUDevice.prototype.createShaderModule
      GPUDevice.prototype.createShaderModule = function(options) {
        if (options.code.includes('morphTargetInfluences') || options.code.includes('texture_2d_array')) {
          self.skinShaderSeen = true
        }
        return create.call(this, options)
      }
    })
    await page.waitForSelector('.studio[data-phase="ready"]')
    await page.click('#prefs')
    assert.equal(await page.isVisible('#scene'),true)
    assert.equal(await page.isVisible('#lensPanel'),true)
    assert.equal(await page.isVisible('.studio.dark'),true)
    await page.uncheck('#match')
    await page.click('[data-bg=""]')
    await page.click('#motionTab')
    assert.equal(await page.isChecked('#enhanced'),false)
    assert.equal(await page.innerText('#gainValue'),'1.25×')
    await page.check('#enhanced')
    await page.click('#defaults')
    await page.click('#trackingTab')
    assert.equal(await page.inputValue('#faceModel'),'glr')
    await page.selectOption('#faceModel','mediapipe')
    await page.click('#panelClose')
    // The panel stops accepting input immediately, but its closing
    // transition keeps the old layout painted until display flips.
    assert.equal(await page.getAttribute('#panel','hidden'),'')
    await page.waitForSelector('#panel',{state:'hidden'})
    assert.equal(await page.getAttribute('.studio','data-renderer'), 'WebGPU')
    assert.equal(await page.getAttribute('.studio','data-render-thread'), 'worker')
    assert.deepEqual(await page.evaluate(() => window.avatarWork), [])
    assert.ok(await page.locator('#portrait').evaluate(canvas => {
      const data = canvas.getContext('2d').getImageData(0,0,132,132).data
      return data.some((value,index) => index % 4 === 3 && value > 200)
    }))
    assert.equal(await preview.evaluate(() => self.skinShaderSeen),true)
    assert.equal(page.url(), url.href)
    assert.equal(await page.evaluate(() => window.cameraRequests), 0)
    const avatars = requests.filter(path => path.endsWith('.vrm'))
    assert.deepEqual(avatars, ['/live/S18-Live-1.0.vrm'])
    assert.equal(await page.innerText('.studio .brand b'), 'S18 动捕')
    // Each realm loads the same Three module URL. With cache disabled
    // by routing, the dedicated worker can make a separate request.
    const engineRequests = requests.filter(path => /\/chunks\/three-.*\.js$/.test(path))
    assert.equal(new Set(engineRequests).size, 1)
    assert.ok(engineRequests.length <= 2)
    const hidden = selector => page.waitForSelector(selector,{state:'hidden'})
    // The floating dock stays inside the preview while settings are closed.
    // Keep the canvas aligned after rotation and drawing buffer changes.
    const bounds = selector => page.locator(selector).boundingBox()
    const checkSurface = async () => {
      const preview = await bounds('#viewport')
      assert.deepEqual(await bounds('#viewport > canvas'), preview)
      return preview
    }
    assert.equal(await page.isVisible('#panel'), false)
    const compact = await checkSurface()
    const dock = await bounds('.actions')
    assert.ok(dock.y > compact.y + compact.height * .7)
    assert.ok(dock.y + dock.height <= compact.y + compact.height)
    const shutter = await bounds('#cam')
    await page.getByRole('button',{name:'开启摄像头',exact:true}).waitFor()
    const shutterRadius = () => page.locator('#cam').evaluate(el => getComputedStyle(el).borderRadius)
    assert.equal(await shutterRadius(),'50%')
    assert.equal(shutter.width,shutter.height)
    assert.ok(Math.abs(shutter.x+shutter.width/2-compact.width/2)<1)
    assert.equal(await page.getAttribute('#avatarToggle','aria-label'),'角色与更多操作')
    assert.equal(await page.isVisible('.mobileTitle'),true)
    const checkMobileComposition = async () => {
      const filters=await page.locator('.studio').evaluate(stage=>Array.from(
        stage.querySelectorAll('.ui, .ui *'), el=>getComputedStyle(el).backdropFilter
      ).filter(value=>value&&value!=='none'))
      assert.deepEqual(filters,[])
    }
    await checkMobileComposition()
    assert.equal(await page.isVisible('#mode'),false)
    assert.ok(shutter.height > dock.height && shutter.height < dock.height*1.35)
    const midY = box => box.y + box.height/2
    let previousX = -1
    for (const id of ['avatarToggle','accessoryToggle','cam','gestureToggle','zoomToggle']) {
      const button = await bounds('#'+id)
      assert.ok(button.x >= previousX && button.width >= 44 && button.height >= 44)
      assert.ok(Math.abs(midY(button)-midY(dock))<1)
      previousX=button.x+button.width
      assert.equal(await page.locator('#'+id+' > svg:visible').count(),1)
    }
    assert.equal(await page.isVisible('#fullscreen'),false)
    await page.tap('#gestureToggle')
    assert.equal(await page.isVisible('#motion .pause'),true)
    await page.tap('#motion')
    assert.equal(await page.getAttribute('#motion','aria-label'),'继续演示')
    await page.tap('#gestureToggle')
    assert.equal(await page.isVisible('#motion .play'),true)
    await page.tap('#motion')
    assert.equal(await page.getAttribute('#motion','aria-label'),'暂停演示')
    assert.equal(await page.evaluate(() => window.cameraRequests),0)
    assert.equal(await page.isVisible('#zero'),false)
    assert.equal(await page.isVisible('[data-shot="0"]'),false)
    await page.tap('#zoomToggle')
    await page.tap('[data-shot="1"]')
    await hidden('#framingOptions')
    assert.equal(await page.innerText('#shotLabel'),'全身')
    await page.tap('#zoomToggle')
    await page.tap('[data-shot="0"]')
    await page.tap('#zoomToggle')
    await page.tap('#zoomIn')
    assert.equal(await page.innerText('#scale'),'115%')
    assert.equal(await page.isVisible('#framingOptions #zero'),true)
    await page.tap('#zero')
    await hidden('#zoomSteps')
    assert.equal(await page.innerText('#scale'),'100%')
    await page.setViewportSize({width:1280,height:800})
    await page.waitForSelector('#panel')
    const wide = await checkSurface()
    assert.ok(wide.x + wide.width <= (await bounds('#panel')).x)
    await page.click('#zoomIn')
    assert.equal(await page.innerText('#scale'), '115%')
    await page.hover('[aria-describedby="faceTip"]')
    assert.equal(await page.isVisible('#faceTip'),true)
    await page.keyboard.press('Escape')
    await hidden('#faceTip')
    await page.click('#fullscreen')
    await page.waitForFunction(() => document.querySelector('#liveHost').shadowRoot.fullscreenElement?.classList.contains('studio'))
    assert.equal(await page.isVisible('#panel'),false)
    assert.equal(await page.isVisible('#liveHome'),false)
    assert.deepEqual(await checkSurface(), {x:0,y:0,width:1280,height:800})
    assert.equal(await page.innerText('#scale'),'115%')
    await page.click('#fullscreen')
    await page.waitForSelector('#fullscreen[aria-pressed="false"]')
    assert.equal(await page.isVisible('#panel'),true)
    assert.equal(await page.isVisible('#liveHome'),true)
    await page.click('#prefs')
    assert.ok((await checkSurface()).width > wide.width)
    await page.click('#zero')
    assert.equal(await page.innerText('#scale'), '100%')
    await page.click('[data-shot="2"]')
    await page.setViewportSize({width:390,height:844})
    await page.waitForSelector('#panel',{state:'hidden'})
    assert.equal(await page.getAttribute('[data-shot="2"]', 'aria-pressed'), 'true')
    await page.click('#prefs')
    const settled = selector => page.locator(selector).evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
    await settled('#panel')
    const sheet = await bounds('#panel')
    await page.tap('[aria-describedby="faceTip"]')
    await page.locator('#faceTip').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
    const tip = await bounds('#faceTip')
    const help = await bounds('[aria-describedby="faceTip"]')
    assert.ok(tip && tip.x >= 0 && tip.x + tip.width <= 390)
    assert.ok(help.y - tip.y - tip.height < 10 && tip.y + tip.height <= help.y)
    await page.tap('[aria-describedby="bodyTip"]')
    await hidden('#faceTip')
    assert.equal(await page.isVisible('#bodyTip'),true)
    await page.tap('#trackingTab')
    await hidden('#bodyTip')
    assert.ok(sheet.y >= compact.y + 200)
    assert.equal(sheet.y + sheet.height,compact.height)
    assert.deepEqual(await checkSurface(),compact)
    assert.ok(await page.locator('#settingsDrawer').evaluate(el=>el.matches(':modal')))
    assert.ok((await bounds('#legs')).y + 23 <= sheet.y + sheet.height)
    await page.touchscreen.tap(180,100)
    await hidden('#panel')
    await page.click('#avatarToggle')
    assert.equal(await page.innerText('#modelVersion'), 'VRM 1.0')
    assert.equal(await page.isChecked('#enhanced'), true)
    const saved = page.waitForEvent('download')
    await page.click('#downloadVRM')
    const downloadVRM = await saved
    assert.equal(downloadVRM.suggestedFilename(),'S18-Live-1.0.vrm')
    assert.ok(readFileSync(await downloadVRM.path()).equals(readFileSync(new URL('../live/S18-Live-1.0.vrm',import.meta.url))))
    await page.click('#prefs')
    await page.locator('#trackingTab').press('ArrowRight')
    assert.equal(await page.getAttribute('#motionTab','aria-selected'),'true')
    await page.locator('#gain').press('ArrowRight')
    assert.equal(await page.innerText('#gainValue'),'1.25×')
    await page.click('#defaults')
    assert.equal(await page.innerText('#gainValue'),'1.2×')
    await page.uncheck('#enhanced')
    assert.match(await page.innerText('#driveInfo'), /基础绑定/)
    await page.check('#enhanced')
    await page.click('#panelClose')
    await page.click('#avatarToggle')
    assert.ok(await page.isVisible('#importVRM'))
    await page.setInputFiles('#vrmFile',{name:'invalid.vrm',mimeType:'application/octet-stream',buffer:Buffer.from('not VRM')})
    await page.getByText(/已保留当前角色/).waitFor()
    assert.equal(await page.innerText('#modelName'), 'S18 Husky • Live')
    await page.keyboard.press('Escape')
    await hidden('#avatarControls')
    await page.click('#prefs')
    assert.equal(await page.isVisible('#tuning'),true)
    await page.click('#sceneTab')
    await page.check('#match')
    assert.equal(await page.isVisible('#lensPanel'),true)
    await page.uncheck('#match')
    await page.click('[data-bg="green"]')
    assert.equal(await page.getAttribute('[data-bg="green"]','aria-pressed'),'true')
    await page.keyboard.press('Escape')
    await hidden('#panel')
    await page.click('#avatarToggle')
    await page.click('#clean')
    await page.waitForSelector('#liveHost[data-clean]', {state:'attached'})
    assert.deepEqual(await checkSurface(),{x:0,y:0,width:390,height:844})
    assert.equal(await page.isVisible('#liveHome'),false)
    await page.tap('#viewport > canvas')
    await page.waitForSelector('#back.visible')
    await page.tap('#back')
    assert.equal(await page.isVisible('#panel'),false)
    await page.click('#avatarToggle')
    await page.click('#clean')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#liveHost:not([data-clean])', {state:'attached'})
    assert.equal(await page.isVisible('#liveDialog'), true)
    await page.click('#prefs')
    assert.equal(await page.isVisible('#scene'),true)
    await page.click('[data-bg=""]')
    await page.click('#trackingTab')
    const grip = await bounds('#grip')
    await page.mouse.move(160,grip.y+10)
    await page.mouse.down()
    await page.mouse.move(160,grip.y+66)
    assert.ok((await bounds('#grip')).y>grip.y+50)
    await page.mouse.move(160,grip.y+280)
    await page.mouse.up()
    await hidden('#panel')
    assert.deepEqual(await checkSurface(),compact)
    await page.tap('#zoomToggle')
    await page.tap('#fullscreen')
    await page.waitForSelector('.studio.expanded.idle',{timeout:12000})
    await hidden('.actions')
    assert.equal(await page.isVisible('#viewport > canvas'),true)
    await page.tap('#viewport > canvas')
    await page.waitForSelector('.actions')
    // A real finger can press as soon as the button reappears. Waiting for
    // several stable GPU frames may exceed the entire three-second timeout.
    const viewButton = await bounds('#zoomToggle')
    await page.touchscreen.tap(viewButton.x+viewButton.width/2,viewButton.y+viewButton.height/2)
    await page.waitForSelector('#framingOptions #fullscreen')
    const exitButton = await bounds('#fullscreen')
    await page.touchscreen.tap(exitButton.x+exitButton.width/2,exitButton.y+exitButton.height/2)
    await page.waitForSelector('#fullscreen[aria-pressed="false"]',{state:'attached'})
    await page.setViewportSize({width:844, height:390})
    await page.click('#prefs')
    await settled('#panel')
    const landscape = await checkSurface()
    assert.equal(landscape.width,844)
    const horizontalSheet = await bounds('#panel')
    assert.equal(horizontalSheet.y+horizontalSheet.height,390)
    await checkMobileComposition()
    const horizontal = await bounds('#cam')
    assert.equal(await shutterRadius(),'50%')
    assert.equal(horizontal.width,horizontal.height)
    assert.ok(Math.abs(horizontal.x+horizontal.width/2-landscape.width/2)<1)
    assert.ok(horizontal.y > landscape.y+landscape.height*.65)
    await page.click('#panelClose')
    await hidden('#panel')
    await page.setViewportSize({width:390,height:844})
    const handLoads = () => requests.filter(path => path.endsWith('Live-Hands.bin')).length
    assert.equal(await page.isChecked('#hands'), false)
    await page.click('#prefs')
    const glrLoads = () => requests.filter(path => path.endsWith('Live-GLR.bin')).length
    assert.equal(await page.inputValue('#faceModel'), 'mediapipe')
    await page.selectOption('#faceModel','glr')
    assert.equal(await page.isVisible('#glrInfo'),true)
    assert.equal(glrLoads(),0)
    const hmrLoads = () => requests.filter(path => path.endsWith('Live-HMR.bin')).length
    assert.equal(await page.inputValue('#bodyModel'), 'full')
    await page.selectOption('#bodyModel','hmr')
    await page.check('#hands')
    assert.equal(hmrLoads(), 0)
    assert.equal(handLoads(), 0)
    await page.click('#panelClose')
    await page.click('#cam')
    await page.locator('#msg').filter({hasText:'摄像头权限'}).waitFor()
    assert.match(await page.innerText('#msg'), /摄像头权限/)
    assert.equal(requests.some(path => path.endsWith('Live-Tracking.bin')), false)

    assert.equal(handLoads(), 0)
    assert.equal(hmrLoads(), 0)
    assert.equal(glrLoads(),0)
    await page.click('#prefs')
    await page.selectOption('#faceModel','mediapipe')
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
    // Both downloads begin after permission, before either one finishes.
    // Pose Lite must run even with the GLR request held indefinitely.
    const base = Promise.withResolvers(), weights = Promise.withResolvers()
    const releaseBase = Promise.withResolvers(), releaseGLR = Promise.withResolvers()
    await page.route('**/Live-Tracking.bin*', async route=>{
      base.resolve()
      await releaseBase.promise
      await route.continue()
    })
    // Hold the actual Hugging Face weights and runtime requests. No external
    // network or paid service is needed for this test.
    await page.context().route(/https:\/\/(huggingface\.co|cdn\.jsdelivr\.net)\//, async route=>{
      if(route.request().url().endsWith('/model.tflite'))weights.resolve()
      await releaseGLR.promise
      await route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'}})
    })
    await page.selectOption('#faceModel','gnm')
    await page.click('#panelClose')
    await page.click('#cam')
    await Promise.all([base.promise,weights.promise])
    releaseBase.resolve()
    const waitForFrames = () => page.waitForFunction(() => document.querySelector('#liveHost').shadowRoot.querySelector('#fps').textContent,{},{timeout:90000})
    await waitForFrames()
    assert.match(await page.textContent('#fps'),/画面 [0-9.]+ · 面捕 [0-9.]+ fps/)
    assert.equal(await page.isVisible('#halfRow'),false)
    assert.equal(handLoads(), 0)
    assert.equal(hmrLoads(), 0)
    assert.equal(glrLoads(),1)
    assert.equal(await page.isVisible('#fps'),false)
    assert.equal(await page.getAttribute('#mode','aria-expanded'),'false')
    await page.click('#mode')
    await page.waitForSelector('#fps')
    assert.ok(await page.isVisible('#inspect3d'))
    await page.locator('#inspect3d').evaluate(el=>el.click())
    assert.ok(await page.isVisible('#gnmView'))
    assert.equal(await page.isVisible('#tongueLine'),false)
    await page.click('#inspectEyes')
    assert.equal(await page.getAttribute('#inspectEyes','aria-pressed'),'true')
    assert.match(await page.getAttribute('#gnmView','aria-label'),/左右眼/)
    await page.click('#inspectEyes')
    assert.match(await page.getAttribute('#gnmView','aria-label'),/口腔/)
    await page.click('#mode')
    await page.click('#prefs')
    const mpLoads = () => requests.filter(path => path.endsWith('Live-Face.bin')).length
    assert.equal(mpLoads(),0)
    await page.selectOption('#faceModel','mediapipe')
    await page.locator('.studio[data-face-model="mediapipe"]').waitFor()
    assert.equal(mpLoads(),1)
    assert.equal(await page.isVisible('#inspect3d'),false)
    assert.equal(await page.isVisible('#inspectEyes'),false)
    assert.equal(await page.isVisible('#gnmView'),false)
    releaseGLR.resolve()
    await page.selectOption('#faceModel','glr')
    await page.locator('#faceStatus').filter({hasText:'可切换到 MediaPipe'}).waitFor()
    assert.equal(await page.inputValue('#faceModel'),'glr')
    assert.equal(await page.getAttribute('.studio','data-face-model'),null)
    await page.selectOption('#faceModel','mediapipe')
    await page.locator('.studio[data-face-model="mediapipe"]').waitFor()
    assert.equal(await page.getAttribute('.studio','data-face-model'),'mediapipe')
    assert.equal(await page.getAttribute('.studio','data-body-model'),'lite')
    assert.equal(await page.evaluate(()=>window.testStream.active),true)
    assert.equal(requests.some(p=>p.endsWith('Live-Full.bin')), false)
    await page.selectOption('#bodyModel','full')
    await page.locator('.studio[data-body-model="full"]').waitFor()
    assert.equal(await page.getAttribute('.studio','data-face-model'),'mediapipe')
    await page.selectOption('#bodyModel','lite')
    await page.locator('.studio[data-body-model="lite"]').waitFor()
    assert.equal(requests.filter(p=>p.endsWith('Live-Lite.bin')).length,1)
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
    await page.getByText(/已用 Pose Lite/).waitFor()
    assert.equal(missing.length, 2)
    assert.equal(missing[1].searchParams.get('retry'), '1')
    assert.equal(missing[1].searchParams.get('v'), missing[0].searchParams.get('v'))
    assert.equal(await page.inputValue('#bodyModel'), 'lite')
    assert.equal(await page.getAttribute('.studio','data-body-model'), 'lite')
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'live')
    assert.equal(await page.evaluate(() => window.cameraRequests), 1)
    await page.check('#hands')
    await page.click('#panelClose')
    await page.click('#gestureToggle')
    assert.equal(await page.innerText('#motion'),'校准')
    await page.click('#motion')
    await page.click('#mode')
    await page.locator('#handLine').waitFor({timeout:90000})
    assert.equal(await page.getAttribute('.studio','data-inference'), 'WebGPU')
    assert.equal(handLoads(), 1)
    if (photo) await page.getByText('1 只手',{exact:true}).waitFor({timeout:60000})
    await page.click('#prefs')
    await page.uncheck('#hands')
    await page.click('#panelClose')
    assert.equal(await page.getAttribute('#handLine','hidden'), '')
    // Swap through both shipped formats with an active inference worker.
    const vrmPath = process.env.VRM_FIXTURE || 'live/S18-Live.vrm'
    const streamCount = () => page.evaluate(() => window.testStream.getTracks().filter(t=>t.readyState==='live').length)
    const loads = requests.filter(p=>p.endsWith('Live-Tracking.bin')).length
    await page.click('#avatarToggle')
    await page.setInputFiles('#vrmFile',vrmPath)
    await page.locator('.studio[data-breed=local] #restore:visible:enabled').waitFor()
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

    // Restart with the network cache disabled by Playwright routing. Both
    // the base and hand packages should be read from Cache Storage.
    await page.click('#prefs')
    await page.check('#hands')
    await page.click('#panelClose')
    await page.click('#cam')
    await waitForFrames()
    await page.waitForFunction(()=>!document.querySelector('#liveHost').shadowRoot.querySelector('#handLine').hidden)
    assert.equal(handLoads(),1)
    assert.equal(requests.filter(p=>p.endsWith('Live-Tracking.bin')).length,1)
    await page.click('#cam')
    await page.evaluate(() => clearInterval(window.timer))
    const stored = await page.evaluate(async () => {
      const cache = await caches.open('husky-motion-v1')
      const urls = (await cache.keys()).map(r => r.url)
      await cache.delete(urls.find(s => s.includes('/Live-Tracking.bin?')))
      return urls.map(url => new URL(url).pathname.split('/').pop()).sort()
    })
    assert.deepEqual(stored,['Live-Face.bin','Live-Full.bin','Live-GLR.bin','Live-Hands.bin','Live-Lite.bin','Live-Tracking.bin','S18-Live-1.0.vrm'])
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
    const closed = preview.waitForEvent('close')
    assert.deepEqual(await page.evaluate(()=>window.hoodGPU),released)
    await page.click('#liveHome')
    await closed
    await route.abort()
    assert.equal(await page.evaluate(() => window.testStream.getTracks()[0].readyState), 'ended')
    assert.equal(await page.locator('#liveDialog').isVisible(), false)
    await page.waitForSelector('#dock:not([inert])')
    assert.ok(await page.evaluate(n=>window.hoodGPU.submits>n,released.submits))
    assert.deepEqual(requests.filter(p=>p.endsWith('.glb')),loadedHood)
    assert.equal(await page.getAttribute('[data-view="45"]', 'aria-pressed'), 'true')
    assert.equal(await page.getAttribute('[data-gaze="keen"]', 'aria-pressed'), 'true')
    // The standalone online entry shares the same cached avatar, including
    // when its renderer is unavailable and there is no access to the VRM URL.
    await page.route('**/*.vrm*',r=>r.abort())
    await page.route('**/mocap.js*',r=>r.abort())
    await page.goto(url.href)
    assert.equal(await page.isVisible('#loadModel'),true)
    const beforeDialog = requests.length
    await page.click('#liveOpen')
    await page.waitForSelector('#liveRetry')
    await page.click('#liveHome')
    assert.equal(await page.isVisible('#loadModel'),true)
    assert.equal(requests.slice(beforeDialog).some(p=>/\.glb$|viewer-/.test(p)),false)
    const beforeLive = requests.length
    await page.goto(new URL('live/',url).href)
    await page.waitForSelector('#liveRetry')
    assert.equal(await page.isVisible('#panel'),false)
    const fromCache = page.waitForEvent('download')
    await page.click('#avatarToggle')
    await page.click('#downloadVRM')
    assert.ok(readFileSync(await (await fromCache).path()).equals(readFileSync('live/S18-Live-1.0.vrm')))
    assert.equal(requests.filter(path => path.endsWith('.vrm')).length,1)
    assert.equal(requests.slice(beforeLive).some(p=>p.endsWith('.glb')),false)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('fullscreen keeps one avatar icon and a working character menu', async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    await page.route('**/mocap.js*', r => r.abort())
    await page.route('**/*.vrm*', r => r.abort())
    await page.goto(new URL('live/',process.env.SITE_URL || 'http://127.0.0.1:3000/').href)
    await page.waitForSelector('#liveRetry')
    const visible = () => page.locator('#avatarToggle svg:visible').evaluateAll(
      icons => icons.map(icon => icon.getAttribute('class')))
    for (const [width,height] of [[390,844],[320,568],[844,390],[1280,800]]) {
      await page.setViewportSize({width,height})
      const mobile = width <= 760 || height <= 530
      const normal = mobile ? ['mobileOnly'] : ['profile','chevron']
      const parent = mobile ? '.actions' : '.viewTools'
      await page.waitForSelector(parent+' #avatarToggle')
      if(mobile)await page.tap('#zoomToggle')
      assert.ok(await page.isVisible(parent+' #fullscreen'))
      assert.deepEqual(await visible(),normal)
      await page.tap('#fullscreen')
      await page.waitForSelector('.studio.expanded')
      assert.deepEqual(await visible(),mobile ? normal : ['profile'])
      await page.tap('#avatarToggle')
      await page.waitForSelector('#avatarControls')
      const {cards,downloadReachable,clearsTitle} = await page.locator('#avatarControls').evaluate(menu => {
        const grid = menu.querySelector('.breeds')
        const extras = Array.from({length: 5}, () => {
          const card = grid.firstElementChild.cloneNode(true)
          card.removeAttribute('id')
          grid.append(card)
          return card
        })
        const cards = Array.from(grid.children, card => ({
          y: card.offsetTop,
          stacked: card.querySelector('svg').getBoundingClientRect().bottom <= card.querySelector('span').getBoundingClientRect().top,
          fits: card.scrollWidth <= card.clientWidth && grid.scrollWidth <= grid.clientWidth
        }))
        menu.scrollTop = menu.scrollHeight
        const box = menu.getBoundingClientRect()
        const clearsTitle = box.top >= menu.closest('.studio').querySelector('.mobileTitle').getBoundingClientRect().bottom
        const download = menu.querySelector('#downloadVRM').getBoundingClientRect()
        const downloadReachable = download.top >= box.top && download.bottom <= box.bottom
        menu.scrollTop = 0
        extras.forEach(card => card.remove())
        return {cards,downloadReachable,clearsTitle}
      })
      assert.ok(cards.every(card => card.stacked && card.fits))
      assert.equal(cards[0].y, cards[1].y)
      assert.ok(cards.at(-1).y > cards[0].y)
      assert.ok(downloadReachable)
      assert.ok(clearsTitle)
      if(mobile){
        const popup = await page.locator('#avatarControls').boundingBox()
        const shutter = await page.locator('#cam').boundingBox()
        assert.ok(popup.y >= 0 && popup.y+popup.height < shutter.y)
      }
      await page.tap('#avatarToggle')
      if(mobile)await page.tap('#zoomToggle')
      await page.tap('#fullscreen')
      await page.waitForSelector('#fullscreen[aria-pressed="false"]',{state:'attached'})
      assert.deepEqual(await visible(),normal)
    }
  } finally {
    await browser.close()
  }
})

test('mobile controls follow the scene and stay usable on a narrow screen', async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({
      viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'
    })
    await page.route('**/mocap.js*',route=>route.abort())
    await page.route('**/*.vrm*',route=>route.abort())
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.tap('#liveOpen')
    await page.waitForSelector('#liveRetry')
    const style = selector => page.locator(selector).evaluate(el=>{
      const s = getComputedStyle(el)
      return [s.color,s.backgroundImage,s.borderTopWidth]
    })
    const daylight = await style('#prefs')
    assert.deepEqual(await style('#liveHome'),daylight)
    assert.deepEqual(await style('.actions'),daylight)
    assert.equal(daylight[2],'0px')
    assert.equal((await style('#cam'))[2],'0px')
    await page.tap('#prefs')
    assert.equal(await page.isVisible('#tracking'),true)
    assert.equal(await page.locator('#tracking [role="group"]').count(),2)
    const focusRing = selector => page.locator(selector).evaluate(el=>el.matches(':focus-visible'))
    assert.equal(await focusRing('#panelClose'),false)
    for(const selector of ['#panelClose','#faceModel','#bodyModel','#arms','#hands','#legs','[aria-describedby="faceTip"]']){
      const box = await page.locator(selector).boundingBox()
      assert.ok(box.width>=44 && box.height>=44 && box.x>=0 && box.x+box.width<=320,selector)
    }
    assert.equal(await page.locator('#faceModel').evaluate(el=>getComputedStyle(el).borderWidth),'0px')
    await page.tap('#sceneTab')
    for(const scene of ['dark','green','']){
      await page.tap('[data-bg="'+scene+'"]')
      const surface = await style('#prefs')
      assert.deepEqual(await style('#liveHome'),surface)
      assert.deepEqual(await style('.actions'),surface)
      assert.equal(surface[0]===daylight[0],scene!=='dark')
    }
    await page.tap('#panelClose')
    await page.locator('#settingsDrawer').waitFor({state:'hidden'})
    assert.equal(await focusRing('#prefs'),false)
    await page.locator('#prefs').press('Enter')
    assert.equal(await focusRing('#panelClose'),true)
    await page.keyboard.press('Escape')
    await page.locator('#settingsDrawer').waitFor({state:'hidden'})
    assert.equal(await focusRing('#prefs'),true)
    for(const width of [375,390,430]){
      await page.setViewportSize({width,height:844})
      const dock = await page.locator('.actions').boundingBox()
      assert.equal(dock.height,64)
      for(const id of ['avatarToggle','accessoryToggle','cam','gestureToggle','zoomToggle']){
        const box = await page.locator('#'+id).boundingBox()
        assert.equal(box.width,id==='cam'?80:64,id)
        assert.equal(box.height,box.width,id)
        assert.equal(box.y,dock.y-(id==='cam'?8:0),id)
      }
    }
    await page.setViewportSize({width:568,height:320})
    for(const selector of ['#liveHome','#prefs','#avatarToggle','#accessoryToggle','#cam','#gestureToggle','#zoomToggle']){
      const box = await page.locator(selector).boundingBox()
      assert.ok(box.width>=44 && box.height>=44 && box.y>=0 && box.y+box.height<=320,selector)
    }
    // Stress the short layout with every optional tracking readout visible.
    await page.locator('.studio').evaluate(root=>{
      root.dataset.phase='ready'
      root.dataset.camera='tracking'
      root.querySelector('#loading').hidden=true
      root.querySelector('#input').classList.remove('off')
      for(const id of ['readout','measures','handLine','tongueLine','inspectEyes','inspect3d']){
        root.querySelector('#'+id).hidden=false
      }
    })
    const details = page.locator('#measures')
    assert.ok(await details.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight))
    const readout = await details.boundingBox()
    assert.ok(readout.x+readout.width<568/2 && readout.y+readout.height<(await page.locator('#cam').boundingBox()).y)
  } finally {
    await browser.close()
  }
})

test('mobile settings follow touch, settle on release and respect reduced motion', async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const input = await page.context().newCDPSession(page)
    const touch = (type,y) => input.send('Input.dispatchTouchEvent',{
      type, touchPoints:y ? [{x:190,y}] : []
    })
    // Exercise the UI independently of the renderer or an avatar transfer.
    await page.route('**/mocap.js*',route=>route.abort())
    await page.route('**/*.vrm*',route=>route.abort())
    await page.goto(new URL('live/',process.env.SITE_URL || 'http://127.0.0.1:3000/').href)
    const drawer = page.locator('#settingsDrawer')
    const panel = page.locator('#panel')
    await page.waitForSelector('#liveRetry')
    await touch('touchStart',836)
    await touch('touchMove',730)
    await page.waitForSelector('#settingsDrawer[data-dragging]')
    const halfway = await panel.boundingBox()
    assert.ok(halfway.y > 700 && halfway.y < 800)
    await touch('touchMove',510)
    await touch('touchEnd')
    await page.waitForSelector('#settingsDrawer:not([data-dragging])[open]')
    await panel.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
    const start = await panel.boundingBox()
    assert.equal(start.y+start.height,844)
    await touch('touchStart',start.y+10)
    await touch('touchMove',start.y+100)
    await page.waitForSelector('#settingsDrawer[data-dragging]')
    await touch('touchCancel')
    await page.waitForSelector('#settingsDrawer:not([data-dragging])[open]')
    await panel.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
    assert.deepEqual(await panel.boundingBox(),start)
    await touch('touchStart',start.y+35)
    await touch('touchMove',start.y+295)
    await touch('touchEnd')
    await drawer.waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>document.activeElement.id),'prefs')
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.tap('#prefs')
    assert.equal(await panel.evaluate(el=>el.getAnimations().length),0)
    await page.keyboard.press('Escape')
    await drawer.waitFor({state:'hidden'})
  } finally {
    await browser.close()
  }
})

test('camera and selected trackers start before the renderer and hand off one stream', {timeout: 150000}, async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true})
    page.setDefaultTimeout(60000)
    const errors = [], packages = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', r => {
      const name = new URL(r.url()).pathname.split('/').pop()
      if (/^Live-.*\.bin$/.test(name)) packages.push(name)
    })
    const renderer = Promise.withResolvers(), avatar = Promise.withResolvers()
    await page.route('**/mocap.js*', route => renderer.resolve(route), {times:1})
    await page.route('**/S18-Live-1.0.vrm*', route => avatar.resolve(route), {times:1})
    await page.addInitScript(() => {
      window.calls = []
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 480
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#32354f'
      setInterval(() => ctx.fillRect(0,0,640,480), 100)
      navigator.mediaDevices.getUserMedia = async options => {
        window.calls.push(options.audio)
        if (window.calls.length === 1) throw new DOMException('denied', 'NotAllowedError')
        if (window.calls.length === 2) {
          const pending = Promise.withResolvers()
          window.grant = () => pending.resolve(window.late = canvas.captureStream(10))
          return pending.promise
        }
        return window.camera = canvas.captureStream(10)
      }
    })
    await page.goto(new URL('live/',process.env.SITE_URL || 'http://127.0.0.1:3000/').href,{waitUntil:'domcontentloaded'})
    await Promise.all([renderer.promise,avatar.promise])
    assert.equal(await page.inputValue('#faceModel'),'gnm')
    // Exercise the optional MediaPipe path without fetching external weights.
    await page.click('#prefs')
    await page.selectOption('#faceModel','mediapipe')
    await page.click('#panelClose')
    assert.deepEqual(await page.evaluate(() => window.calls), [])
    await page.click('#cam')
    await page.locator('#msg').filter({hasText:'摄像头权限'}).waitFor()
    await page.click('#cam')
    await page.locator('.studio[data-camera="requesting"]').waitFor()
    await page.getByRole('button',{name:'取消开启',exact:true}).waitFor()
    await page.click('#cam')
    assert.deepEqual(packages, [])
    await page.click('#cam')
    await page.locator('.studio[data-camera="setup"]').waitFor()
    await page.evaluate(() => window.grant())
    await page.waitForFunction(() => !window.late.active)
    assert.equal(await page.isVisible('#signals'), false)
    assert.equal(await page.locator('#input').evaluate(video => video.classList.contains('off')), true)
    assert.equal(await page.isVisible('#self'),false)
    await page.getByRole('button',{name:'关闭摄像头',exact:true}).waitFor()
    assert.equal(await page.isEnabled('#mode'),true)
    await page.click('#mode')
    await page.click('#self')
    await page.locator('.studio[data-inference="WebGPU"][data-face-model="mediapipe"][data-phase="loading"]').waitFor()
    assert.equal(await page.evaluate(() => {
      const video = document.querySelector('#input')
      return video.srcObject === window.camera && !video.paused && video.videoWidth === 640
    }), true)
    assert.equal(await page.isVisible('#input'),true)
    assert.equal(await page.isVisible('#loadLabel'),true)
    await page.tap('#gestureToggle')
    assert.equal(await page.isEnabled('#motion'),false)
    assert.equal(await page.isVisible('#motion .calibrate'),true)
    const expected=['Live-Face.bin','Live-Full.bin','Live-Tracking.bin']
    assert.deepEqual(packages.sort(),expected)
    await (await avatar.promise).continue()
    await (await renderer.promise).continue()
    await page.locator('.studio[data-phase="ready"][data-camera="tracking"]').waitFor()
    assert.equal(await page.innerText('#motion'),'校准')
    assert.equal(await page.isEnabled('#motion'),true)
    assert.equal(await page.isVisible('#motion .calibrate'),true)
    await page.tap('#mode')
    await page.waitForSelector('#gestureMenu',{state:'hidden'})
    await page.locator('#fps').filter({hasText:'fps'}).waitFor()
    assert.equal(await page.evaluate(() => document.querySelector('#input').srcObject === window.camera),true)
    assert.deepEqual(await page.evaluate(() => window.calls),[false,false,false])
    assert.deepEqual(packages.sort(),expected)
    await page.click('#cam')
    assert.equal(await page.evaluate(() => window.camera.active),false)
    assert.equal(await page.getAttribute('#motion','aria-label'),'暂停演示')
    assert.equal(await page.isVisible('#fullscreen'),false)
    await page.tap('#gestureToggle')
    assert.equal(await page.isVisible('#motion .pause'),true)
    assert.deepEqual(errors,[])
  } finally {
    await browser.close()
  }
})

test('a preview failure releases an early camera and retry does not reopen it', {timeout:60000}, async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const first = Promise.withResolvers(), retry = Promise.withResolvers()
    await page.route('**/mocap.js*', route => {
      if (route.request().url().includes('retry=')) retry.resolve(route)
      else first.resolve(route)
    })
    await page.route('**/S18-Live-1.0.vrm*', () => {})
    await page.addInitScript(() => {
      window.calls = 0
      navigator.mediaDevices.getUserMedia = async () => {
        window.calls++
        const canvas = document.createElement('canvas')
        const stream = window.camera = canvas.captureStream(5)
        canvas.getContext('2d').fillRect(0,0,80,80)
        return stream
      }
    })
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.click('#liveOpen')
    await page.click('#cam')
    await page.locator('.studio[data-camera="setup"]').waitFor()
    await (await first.promise).abort()
    await page.waitForSelector('#liveRetry')
    assert.equal(await page.evaluate(() => window.camera.active),false)
    assert.equal(await page.isEnabled('#cam'),false)
    await page.click('#liveRetry')
    await retry.promise
    assert.equal(await page.isEnabled('#cam'),true)
    assert.equal(await page.evaluate(() => window.calls),1)
    await page.click('#cam')
    await page.locator('.studio[data-camera="setup"]').waitFor()
    await page.click('#liveHome')
    assert.equal(await page.evaluate(() => window.camera.active),false)
  } finally {
    await browser.close()
  }
})

// Compare the pixels from the built shader. Correct blink weights alone
// cannot catch a swapped atlas half, or a shadow attached to the iris.
test('S18 shades each iris from its own moving eyelid', {timeout: 180000}, async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:768,height:270}})
    const url = new URL('eye-test',process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.route(url.href,r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas></canvas></body>'}))
    await page.goto(url.href)
    const entry = readdirSync(new URL('../docs/chunks/',import.meta.url)).find(f=>/^render-stage-.*\.js$/.test(f))
    await page.evaluate(async entry=>{
      const {createStage}=await import('./docs/chunks/'+entry)
      const stage=await createStage(document.querySelector('canvas'),390,new AbortController().signal,()=>{},console.error)
      await stage.load(await (await fetch('./live/S18-Live-1.0.vrm')).blob())
      window.drawEyes=expressions=>stage.draw({
        width:768,height:270,ratio:1,position:[0,1.690,2.045],rotation:[0,0,0,1],
        fov:2.1,enhanced:true,shadow:false,
        motion:{
          head:{pitch:0,yaw:0,roll:0,expressions:{aa:0,ih:0,ou:0,ee:0,oh:0,...expressions}},
          lean:0,sy:0,sp:0,follow:0,legs:Array(2).fill({hip:0,knee:0,ankle:0,open:0}),
          arms:[],hands:{},now:1,dt:1/30,ease:.3
        }
      }).then(()=>{})
    },entry)
    async function frame(expressions={},shift=0) {
      await page.evaluate(values=>window.drawEyes(values),expressions)
      const png=await page.screenshot()
      return page.evaluate(async ({src,shift})=>{
        const bitmap=await createImageBitmap(await (await fetch(src)).blob())
        const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')
        ctx.drawImage(bitmap,0,0)
        bitmap.close()
        // Sample the lower iris ring, excluding pupil and corneal reflection.
        // Full vertical gaze translates the ring by 14 pixels in this crop.
        function ring(cx) {
          const {data}=ctx.getImageData(cx-34,137+shift,69,35)
          const luma=[]
          for(let i=0;i<data.length;i+=4){
            const r=Math.hypot(i/4%69-34,Math.floor(i/276))
            if(r>25&&r<34)luma.push(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])
          }
          return luma.sort((a,b)=>a-b)[Math.floor(luma.length/2)]
        }
        return [ring(216),ring(551)]
      },{src:'data:image/png;base64,'+png.toString('base64'),shift})
    }
    const [brown,blue]=await frame()
    assert.ok(brown>85&&blue>brown&&blue<195)
    const left=await frame({blinkLeft:1}),right=await frame({blinkRight:1})
    assert.ok(Math.abs(left[0]-brown)<3&&Math.abs(left[1]-blue)>10)
    assert.ok(Math.abs(right[1]-blue)<3&&Math.abs(right[0]-brown)>10)
    const up=await frame({lookUp:1},-14)
    assert.ok(up[1]<blue-7,'the raised iris must move into the shadow of the upper lid')
  } finally {
    await browser.close()
  }
})

test('mobile accessories and cues survive swaps between two independent VRMs', {timeout:180000}, async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const requests=[],errors=[]
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('.vrm'))requests.push(r.url())})
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.click('#liveOpen')
    await page.waitForSelector('.studio[data-phase=ready]')
    await page.tap('#gestureToggle')
    assert.deepEqual(await page.locator('#gestureMenu [data-gesture]').allTextContents().then(a=>a.map(s=>s.trim())),['挥手','点头','欢呼','四点支撑'])
    await page.tap('#motion')
    await page.tap('#accessoryToggle')
    assert.equal(await page.getAttribute('#gestureToggle','aria-expanded'),'false')
    const bands=page.getByRole('button',{name:'硅胶束带',exact:true})
    assert.equal(await bands.getAttribute('aria-pressed'),'false')
    await bands.tap()
    assert.equal(await page.getAttribute('[data-hat=none]','aria-pressed'),'false')
    await page.tap('#accessoryToggle')
    await page.tap('[data-hat=santa]')
    assert.equal(await page.getAttribute('[data-hat=santa]','aria-pressed'),'true')
    assert.equal(await page.getAttribute('#harness','aria-pressed'),'true')
    await page.tap('#avatarToggle')
    assert.deepEqual(requests.map(r=>new URL(r).pathname),['/live/S18-Live-1.0.vrm'])
    await page.tap('#shiba')
    await page.waitForSelector('.studio[data-breed=shiba]')
    await page.waitForFunction(()=>{
      const context=document.querySelector('#liveHost').shadowRoot.querySelector('#portrait').getContext('2d')
      const pixels=context.getImageData(0,0,132,132).data
      let gold=0
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>160&&pixels[i]>pixels[i+2]+65)gold++
      return gold>300
    })
    assert.equal(await page.getAttribute('#shiba','aria-pressed'),'true')
    assert.equal(await page.getAttribute('[data-hat=santa]','aria-pressed'),'true')
    assert.equal(await page.isChecked('#enhanced'),true)
    await page.tap('#accessoryToggle')
    assert.equal(await bands.getAttribute('aria-pressed'),'true')
    await bands.tap()
    assert.equal(await page.getAttribute('#harness','aria-pressed'),'false')
    assert.equal(await page.getAttribute('[data-hat=santa]','aria-pressed'),'true')
    await page.tap('#accessoryToggle')
    await bands.tap()
    await page.tap('#accessoryToggle')
    await page.tap('[data-hat=none]')
    assert.equal(await page.getAttribute('#harness','aria-pressed'),'false')
    assert.equal(await page.getAttribute('[data-hat=santa]','aria-pressed'),'false')
    assert.equal(await page.getAttribute('[data-hat=none]','aria-pressed'),'true')
    await page.tap('#avatarToggle')
    const pending=page.waitForEvent('download')
    await page.tap('#downloadVRM')
    const file=await pending
    assert.equal(file.suggestedFilename(),'S18-Shiba-1.0.vrm')
    const bytes=readFileSync(await file.path())
    assert.equal(bytes.readUInt32LE(8),bytes.length)
    const parse=buf=>JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)))
    const original=parse(readFileSync('live/S18-Live-1.0.vrm'))
    assert.ok(bytes.equals(readFileSync('live/S18-Shiba-1.0.vrm')))
    const shiba=parse(bytes)
    const ext=shiba.extensions.VRMC_vrm
    assert.equal(ext.meta.name,'S18 Shiba • Live')
    assert.deepEqual(ext.humanoid,original.extensions.VRMC_vrm.humanoid)
    assert.deepEqual(ext.expressions,original.extensions.VRMC_vrm.expressions)
    const hood=doc=>doc.accessors[doc.meshes.find(m=>m.name==='Hood').primitives[0].attributes.POSITION]
    assert.ok(hood(shiba).max[0]>hood(original).max[0])
    assert.ok(hood(shiba).max[2]<hood(original).max[2])
    await page.tap('#restore')
    await page.waitForSelector('.studio[data-breed=husky]')
    assert.equal(await page.getAttribute('#restore','aria-pressed'),'true')
    assert.deepEqual(requests.map(r=>new URL(r).pathname),['/live/S18-Live-1.0.vrm','/live/S18-Shiba-1.0.vrm'])
    assert.equal(await page.evaluate(async url=>!!await (await caches.open('husky-motion-v1')).match(url),requests[1]),true)
    await page.tap('#gestureToggle')
    await page.tap('button[data-gesture=wave]')
    await page.waitForSelector('.studio[data-gesture=wave]')
    await page.waitForSelector('.studio:not([data-gesture])')
    const pose=page.locator('button[data-gesture=tabletop]')
    await page.tap('#gestureToggle')
    await pose.tap()
    await page.waitForSelector('.studio[data-gesture=tabletop] [data-shot="1"][aria-pressed=true]',{state:'attached'})
    assert.equal(await pose.getAttribute('aria-pressed'),'true')
    await page.tap('#gestureToggle')
    await pose.tap()
    await page.waitForSelector('.studio:not([data-gesture]) [data-shot="0"][aria-pressed=true]',{state:'attached'})
    assert.equal(await pose.getAttribute('aria-pressed'),'false')
    assert.equal(await page.getAttribute('#motion','data-state'),'play')
    assert.deepEqual(errors,[])
  } finally {
    await browser.close()
  }
})

test('the white tiger loads on selection, renders its own portrait and downloads the same cached VRM', {timeout:240000}, async () => {
  const browser = await openBrowser()
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const requests=[], errors=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror', e=>errors.push(e.message))
    page.on('console', msg=>{
      if(msg.type()==='error' && /WebGPU|WGSL|Shader Error|GPUValidationError/.test(msg.text()))errors.push(msg.text())
    })
    page.on('request', r=>{ if(new URL(r.url()).pathname.endsWith('.vrm')) requests.push(r.url()) })
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:3000/')
    await page.tap('#liveOpen')
    await page.waitForSelector('.studio[data-phase=ready]')
    await page.tap('#gestureToggle')
    await page.tap('#motion')
    await page.tap('#accessoryToggle')
    await page.tap('#harness')
    await page.tap('#avatarToggle')
    assert.deepEqual(await page.locator('.breeds span').allTextContents(), ['哈士奇','柴犬','白虎'])
    assert.deepEqual(requests.map(r=>new URL(r).pathname), ['/live/S18-Live-1.0.vrm'])
    const selectTiger = async () => {
      await page.tap('#tiger')
      await page.waitForSelector('.studio[data-breed=tiger]')
      await page.waitForFunction(()=>{
        const canvas=document.querySelector('#liveHost').shadowRoot.querySelector('#portrait')
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
        let orange=0
        for(let i=0;i<data.length;i+=4){
          if(data[i]>190&&data[i+1]>90&&data[i+2]<85)orange++
        }
        return orange>55
      })
      assert.equal(await page.getAttribute('#tiger','aria-pressed'),'true')
      assert.equal(await page.isDisabled('#harness'),true)
      assert.equal(await page.getAttribute('#harness','aria-pressed'),'false')
    }
    await selectTiger()
    await page.tap('#avatarToggle')
    const [file]=await Promise.all([page.waitForEvent('download'),page.tap('#downloadVRM')])
    assert.equal(file.suggestedFilename(),'S18-Tiger-1.0.vrm')
    assert.ok(readFileSync(await file.path()).equals(readFileSync('live/S18-Tiger-1.0.vrm')))
    await page.tap('#restore')
    await page.waitForSelector('.studio[data-breed=husky]')
    assert.equal(await page.isDisabled('#harness'),false)
    await page.tap('#avatarToggle')
    await selectTiger()
    assert.deepEqual(requests.map(r=>new URL(r).pathname), ['/live/S18-Live-1.0.vrm','/live/S18-Tiger-1.0.vrm'])
    assert.equal(await page.evaluate(async url=>!!await (await caches.open('husky-motion-v1')).match(url),requests[1]),true)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
