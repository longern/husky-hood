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
  assert.equal(root.replace('\n<!-- Generated from docs/index.html by npm run build. -->\n<base href="./docs/">\n',''),html)
  const links = [...html.matchAll(/<a [^>]*href="([^"?]+)\?v=([a-f0-9]+)" download="([^"]+)"/g)]
  assert.equal(links.length,7)
  for (const [,name,key,download] of links) {
    assert.match(name,/-S18[.-]/)
    assert.equal(name,download)
    assert.ok(createHash('sha256').update(read(name)).digest('hex').startsWith(key),name)
  }
  assert.match(html, /data-avatar="\.\.\/live\/S17b-Live-1\.0\.vrm\?v=/)
  assert.match(html, /rel="preload" as="fetch" href="Husky-S18\.glb\?v=/)
})

test('S18 preview patches, printed PVC faces and shadow layers match the meshes', () => {
  const [hood] = glb('Husky-S18.glb')
  const [eyes,frame] = glb('Husky-EyeMesh-S18.glb')
  const [head] = glb('AM-056-tinted.glb')
  assert.equal(hood.name,'Latex')
  assert.equal(hood.nominalShellMm,3)
  assert.equal(hood.circumferenceMm,560)
  assert.equal(eyes.name,'EyeMesh')
  assert.equal(frame.name,'WarmWhiteFrame')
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
