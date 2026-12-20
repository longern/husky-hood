// Run on the built Pages site, with no camera, GPU or network dependency.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'

const site = process.env.SITE_URL || 'http://127.0.0.1:3000/'
const read = name => readFileSync(new URL('../docs/' + name, import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function expectedEyePrint(style) {
  const bytes = read('Husky-EyeMesh-S18.glb')
  if (style === 'original') return sha(bytes)
  const inks = read('Eye-Prints-S18.bin')
  const length = bytes.readUInt32LE(12)
  const {meshes, accessors, bufferViews} = JSON.parse(bytes.subarray(20, 20 + length))
  const mesh = meshes.find(m => m.name === 'EyeMesh')
  const acc = accessors[mesh.primitives[0].attributes.COLOR_0]
  const start = 28 + length + bufferViews[acc.bufferView].byteOffset + (acc.byteOffset || 0)
  const count = mesh.extras.frontVerticesPerEye
  let source = ['soft', 'balanced', 'keen'].indexOf(style) * count * 6
  for (const first of [0, acc.count / 2]) {
    for (let i = first; i < first + count; i++) {
      bytes.set(inks.subarray(source, source + 3), start + 4 * i)
      source += 3
    }
  }
  return sha(bytes)
}

test('Pages viewer hydrates, keeps links usable, and loads accessories on demand', {timeout: 160000}, async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'})
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true})
    const paths = [], errors = []
    page.on('request', request => paths.push(new URL(request.url()).pathname))
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'gpu', {value: undefined})
      const context = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === '2d' ? context.call(this, type, ...args) : null
      }
    })
    const click = selector => page.locator(selector).click()
    const tool = name => click('button[aria-controls="' + name + '"]')
    const pressed = async (selector, active) =>
      assert.equal(await page.getAttribute(selector, 'aria-pressed'), String(active), selector)

    await page.goto(new URL('docs/?view=45&eyeMesh=off&opacity=40', site).href)
    assert.equal(await page.innerText('#loadModel'), '加载模型')
    await click('#download')
    assert.equal(await page.locator('#downloads a').count(), 7)
    await page.keyboard.press('Escape')
    assert.equal(paths.some(path => /\.glb$|\.bin$|\.vrm$|chunks\/|studio\.js|mocap\.js/.test(path)), false)
    await click('#loadModel')
    await page.waitForSelector('#dock:not([inert])')
    assert.equal(await page.isVisible('#loadModel'),false)
    assert.equal(await page.innerText('#status'), 'CPU 3D')
    await pressed('[data-view="45"]', true)
    await pressed('#translucent', true)
    assert.equal(await page.inputValue('#opacity'), '40')
    assert.equal(paths.some(path => /Eye-Prints|EyeMesh|Back-S18|Dome-S18|mocap|Live-|\.vrm/.test(path)), false)
    await tool('material')
    await page.locator('#opacity').press('ArrowRight')
    assert.equal(await page.innerText('#opacityPanel output'), '45%')
    await click('#translucent')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#material', {state: 'hidden'})
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-controls')), 'material')
    await tool('views')
    await click('[data-view="top"]')
    await pressed('[data-view="top"]', true)
    assert.equal(await page.isVisible('#views'), false)
    await click('#reset')
    await pressed('[data-view="front"]', true)
    await tool('display')
    await click('#head')
    await click('#mask')
    await pressed('#head', true)
    await pressed('#mask', false)
    await click('#noEars')
    await page.waitForSelector('#earNotice')
    await pressed('#mask', true)
    await tool('accessories')
    await click('#zipper')
    await page.waitForSelector('#zipNotice')
    await page.route('**/Husky-EyeMesh*.glb*', route => route.abort(), {times: 1})
    await click('#eyeMesh')
    await page.waitForSelector('#eyeMeshError')
    await pressed('#eyeMesh', false)
    await click('#eyeMesh')
    await page.waitForSelector('#eyeMeshInfo')
    for (const style of ['soft', 'balanced', 'keen', 'original']) {
      if (!await page.isVisible('#accessories')) await tool('accessories')
      await click('[data-gaze="' + style + '"]')
      await click('#download')
      const event = page.waitForEvent('download')
      await click('#eyeMeshFile')
      const file = await event
      const suffix = style === 'original' ? '' : '-' + style[0].toUpperCase() + style.slice(1)
      assert.equal(file.suggestedFilename(), 'Husky-EyeMesh-S18' + suffix + '.glb')
      const data = readFileSync(await file.path())
      assert.equal(sha(data), expectedEyePrint(style))
      const {meshes, nodes} = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)))
      assert.deepEqual(nodes.map(o => o.name), ['EyeMesh'])
      assert.equal(meshes.length, 1)
      assert.equal(meshes[0].extras.holesPerEye, 647)
      assert.equal(meshes[0].extras.removableFrame, false)
      await file.delete()
    }
    assert.equal(paths.filter(path => /Back-S18|Dome-S18/.test(path)).length, 2)
    assert.equal(paths.some(path => /mocap|Live-|\.vrm/.test(path)), false)

    // The root uses a different base URL. The menu must work even when
    // the renderer does not load, without waking the live player.
    await page.route('**/Husky-S18.glb*', route => route.abort())
    await page.setViewportSize({width: 1200, height: 800})
    await page.goto(site)
    await click('#loadModel')
    await page.getByText(/模型加载失败/).waitFor()
    await click('#download')
    const links = await page.locator('#downloads a').evaluateAll(items =>
      items.map(a => [a.download, new URL(a.href).pathname]))
    assert.equal(links.length, 7)
    for (const [name, path] of links) assert.equal(path, new URL('docs/' + name, site).pathname)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
