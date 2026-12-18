// Run against the built site. No physical camera or microphone is used.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'

test('motion loads in stages and releases the camera on return', {timeout: 180000}, async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  try {
    const page = await browser.newPage({viewport:{width:390, height:844}, isMobile:true, hasTouch:true})
    const requests = []
    const errors = []
    page.on('request', r => requests.push(new URL(r.url()).pathname))
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', message => {
      if (message.type() === 'error' && /THREE.WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/.test(message.text())) {
        errors.push(message.text())
      }
    })
    await page.addInitScript(() => {
      // A Three.js upgrade can silently change the shader chunk we patch.
      const gl = WebGL2RenderingContext.prototype
      const shaderSource = gl.shaderSource
      gl.shaderSource = function(shader, source) {
        if (source.includes('rectAreaLight.color *= getShadow') && source.includes('vPolish')) {
          window.suitShaderSeen = true
        }
        return shaderSource.call(this, shader, source)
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
    assert.equal(requests.some(path => /mocap|Live-Tracking|\.vrm|\/live\//.test(path)), false)

    // A one-off network failure must offer an in-page retry.
    await page.route('**/mocap.js*', route => route.abort(), {times:1})
    await page.click('#liveOpen')
    await page.click('#liveRetry')
    await page.waitForSelector('#cam:enabled')
    await page.waitForFunction(() => window.suitShaderSeen)
    assert.equal(page.url(), url.href)
    assert.equal(await page.evaluate(() => window.cameraRequests), 0)
    // The failed module request can cancel a parallel VRM request before the retry.
    const avatars = requests.filter(path => path.endsWith('.vrm'))
    assert.deepEqual([...new Set(avatars)], ['/live/S17b-Live-1.0.vrm'])
    assert.equal(await page.innerText('.studio .brand b'), 'S17b 动捕')
    await page.click('#cam')
    await page.waitForSelector('#cam:enabled')
    assert.match(await page.innerText('#msg'), /摄像头权限/)
    assert.equal(requests.some(path => path.endsWith('Live-Tracking.bin')), false)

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
