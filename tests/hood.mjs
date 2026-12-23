// No GPU or network required. Run after npm run build.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL('../docs/' + file, import.meta.url))
const html = read('index.html').toString()

function glb(file) {
  const buffer = read(file)
  assert.equal(buffer.toString('ascii',0,4),'glTF')
  assert.equal(buffer.readUInt32LE(4),2)
  assert.equal(buffer.readUInt32LE(8),buffer.length)
  const json = JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)))
  return json.meshes.map(mesh => ({
    name: mesh.name,
    vertices: json.accessors[mesh.primitives[0].attributes.POSITION].count,
    ...mesh.extras
  }))
}

test('both Pages entry points share the same S18 downloads and content keys', () => {
  const root = read('../index.html').toString()
  assert.equal(root.replace('<base href="./docs/">\n',''),html)
  const links = [...html.matchAll(/<a [^>]*href="([^"?]+)\?v=([a-f0-9]+)" download="([^"]+)"/g)]
  assert.equal(links.length,7)
  for (const [,name,key,download] of links) {
    assert.match(name,/-S18[.-]/)
    assert.equal(name,download)
    assert.ok(createHash('sha256').update(read(name)).digest('hex').startsWith(key),name)
  }
  assert.match(html, /data-avatar="\.\.\/live\/S18-Live-1\.0\.vrm\?v=/)
  assert.match(html, /id="loadModel">加载模型<\/button>/)
  assert.doesNotMatch(html, /rel="(?:module)?preload"[^>]+(?:\.glb|viewer-|three-)/)
})

test('S18 preview patches, printed PVC faces and shadow layers match the meshes', () => {
  const [hood] = glb('Husky-S18.glb')
  const inserts = glb('Husky-EyeMesh-S18.glb')
  const [eyes] = inserts
  const [head] = glb('AM-056-tinted.glb')
  assert.equal(hood.name,'Latex')
  assert.equal(hood.nominalShellMm,3)
  assert.equal(hood.circumferenceMm,560)
  assert.equal(eyes.name,'EyeMesh')
  assert.equal(inserts.length, 1)
  assert.equal(eyes.removableFrame, false)
  assert.equal(eyes.pitchMm, 1)
  assert.equal(eyes.stockMm, .45)
  assert.equal(eyes.innerRadiusMm, 29.07)
  assert.match(eyes.layout, /60 degree staggered/)
  assert.match(html, /四款眼片纸样/)
  assert.doesNotMatch(html, /软框/)
  assert.equal(eyes.holesPerEye,647)
  assert.equal(eyes.diameterMm,.5)
  assert.equal(hood.printedEyeHeightMm,eyes.printedEyeHeightMm)
  assert.equal((hood.centreCrownHeightMm - eyes.printedEyeHeightMm).toFixed(1),'110.3')
  const preview = attr => read(html.match(new RegExp('data-'+attr+'="([^"?]+)'))[1])
  const inks = preview('prints')
  const bytes = eyes.frontVerticesPerEye * 2 * 3
  assert.equal(inks.length,3 * bytes)
  const styles = [0,1,2].map(i => createHash('sha256').update(inks.subarray(i*bytes,(i+1)*bytes)).digest('hex'))
  assert.equal(new Set(styles).size,3)
  const shadow = preview('shadow')
  assert.equal(shadow.length,2 * head.vertices)
  assert.ok(shadow.subarray(head.vertices).some((v,i)=>v>shadow[i]))
  assert.ok(shadow.subarray(head.vertices).every((v,i)=>v>=shadow[i]))
  const dome = preview('dome')
  assert.equal(dome.length,8 + dome.readUInt32LE(0)*dome.readUInt32LE(4)*36)
  assert.equal(preview('back').readUInt32LE(0),hood.vertices)
})

test('the asset catalog matches every published file, including the deferred player', () => {
  const assets = JSON.parse(html.match(/<script type="application\/json" id="assets">([^<]+)<\/script>/)[1])
  for (const [id, {name, url, size}] of Object.entries(assets)) {
    const bytes = read(name)
    assert.equal(size, (bytes.length / 1e6).toFixed(1) + ' MB')
    const hash = createHash('sha256').update(bytes).digest('hex')
    assert.equal(url, name + '?v=' + hash.slice(0, id === 'hmr' ? 16 : 12))
  }
  assert.equal(assets.motion.name, 'mocap.js')
  assert.equal(assets.avatar.name, '../live/S18-Live-1.0.vrm')
  assert.equal(assets.shiba.name, '../live/S18-Shiba-1.0.vrm')
  assert.equal(assets.shiba.sha256.length, 64)
  assert.equal(assets.tiger.name, '../live/S18-Tiger-1.0.vrm')
  assert.equal(assets.tiger.sha256.length, 64)
  assert.doesNotMatch(html, /rel="(?:module)?preload"[^>]+(?:mocap|Live-|\.vrm)/)
})
