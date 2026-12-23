// Each scenario gets fresh storage. Reuse Chromium only within the test file.
import assert from 'node:assert/strict'
import { after } from 'node:test'
import { chromium } from 'playwright-core'

export const site = process.env.SITE_URL || 'http://127.0.0.1:3000/'
export const standalone = new URL('live/', site).href
let browser
after(() => browser?.close())

export async function motionPage(t, {webgpu = true, ...options} = {}) {
  browser ??= await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: webgpu ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-unsafe-webgpu',
      '--enable-features=Vulkan', '--use-vulkan=swiftshader'] : ['--disable-gpu']
  })
  const page = await browser.newPage({
    viewport: {width:390, height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce', ...options
  })
  const requests = [], errors = []
  page.on('request', r => requests.push(new URL(r.url()).pathname))
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && /WebGPU|Shader Error|WGSL|GPUValidationError/.test(m.text())) errors.push(m.text())
  })
  t.after(async () => {
    await page.context().close()
    assert.deepEqual(errors, [])
  })
  return {page, requests}
}
