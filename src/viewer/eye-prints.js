const names = ['soft', 'balanced', 'keen'] // RGB blocks in model/eye_print.py

// GLTFLoader unpacks the colour attribute. Reuse its bytes in the download,
// leaving the frame, backing, hole walls and other attributes untouched.
function inkLayer(file, gltf, inks) {
  const { meshes, accessors, bufferViews } = gltf.parser.json
  const mesh = meshes.find(m => m.name === 'EyeMesh')
  const acc = accessors[mesh.primitives[0].attributes.COLOR_0]
  const view = bufferViews[acc.bufferView]
  const color = gltf.scene.getObjectByName('EyeMesh').geometry.getAttribute('color')
  const count = mesh.extras.frontVerticesPerEye
  const half = acc.count / 2
  const block = 2 * count * 3
  if (inks.length !== block * names.length || count > half ||
      !(color.array instanceof Uint8Array) || color.itemSize !== 4 ||
      color.count !== acc.count || (view.byteStride || 4) !== 4) {
    throw new Error('Incompatible S18 eye print data')
  }

  const jsonLength = new DataView(file).getUint32(12, true)
  const start = 28 + jsonLength + (view.byteOffset || 0) + (acc.byteOffset || 0)
  const originalColors = new Uint8Array(file, start, color.array.byteLength)
  const before = new Uint8Array(file, 0, start)
  const after = new Uint8Array(file, start + originalColors.length)
  return function apply(style) {
    const index = names.indexOf(style)
    if (index < 0) {
      color.array.set(originalColors)
    } else {
      let source = index * block
      for (const offset of [0, half]) {
        for (let i = offset; i < offset + count; i++) {
          color.array[i*4] = inks[source++]
          color.array[i*4 + 1] = inks[source++]
          color.array[i*4 + 2] = inks[source++]
        }
      }
    }
    color.needsUpdate = true
    if (index >= 0) return new Blob([before, color.array, after], {type: 'model/gltf-binary'})
  }
}

export async function loadEyes(loader, assets, signal) {
  async function bytes(url) {
    const response = await fetch(url, {signal})
    if (!response.ok) throw new Error('HTTP ' + response.status)
    return response.arrayBuffer()
  }
  const [file, inks] = await Promise.all([
    bytes(assets.eyes.url),
    bytes(assets.prints.url).catch(error => {
      if (!signal.aborted) console.warn('Using original eye print', error)
      return null
    })
  ])
  const gltf = await loader.parseAsync(file, '')
  signal.throwIfAborted()
  const part = gltf.scene
  if (!part.getObjectByName('EyeMesh')?.isMesh) throw new Error('Missing eye mesh')
  let apply
  try {
    if (inks) apply = inkLayer(file, gltf, new Uint8Array(inks))
  } catch (error) {
    console.warn('Using original eye print', error)
  }
  let style, url
  function release() {
    if (url) URL.revokeObjectURL(url)
    url = null
  }
  signal.addEventListener('abort', release, {once: true})
  function select(next) {
    if (next === style) return null
    const blob = apply?.(next)
    release()
    style = next
    if (!blob) return assets.eyes
    url = URL.createObjectURL(blob)
    const suffix = next[0].toUpperCase() + next.slice(1)
    return {...assets.eyes, url, name: assets.eyes.name.replace('.glb', '-' + suffix + '.glb')}
  }
  return {part, select, hasPrints: !!apply}
}
