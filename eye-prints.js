import { setPressed } from './toolbar.js'

const names = ['soft', 'balanced', 'keen'] // RGB blocks in model/eye_print.py
const download = document.querySelector('#eyeMeshFile')
const original = { url: download.href, name: download.download }
const picker = document.querySelector('#gazes')
const buttons = [...picker.querySelectorAll('button')]
let objectURL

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
    throw new Error('Incompatible S12 eye print data')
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
    if (objectURL) URL.revokeObjectURL(objectURL)
    objectURL = null
    if (index >= 0) {
      const glb = new Blob([before, color.array, after], {type: 'model/gltf-binary'})
      objectURL = URL.createObjectURL(glb)
    }
    download.href = objectURL || original.url
    const suffix = style[0].toUpperCase() + style.slice(1)
    download.download = objectURL ? original.name.replace('.glb', '-' + suffix + '.glb') : original.name
  }
}

async function bytes(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.arrayBuffer()
}

export async function loadEyes(loader, preferred, redraw) {
  const [file, inks] = await Promise.all([
    bytes(original.url),
    bytes(picker.dataset.prints).catch(error => {
      console.warn('Using original eye print', error)
      return null
    })
  ])
  const gltf = await loader.parseAsync(file, '')
  const part = gltf.scene
  if (!part.getObjectByName('EyeMesh')?.isMesh) throw new Error('Missing eye mesh')
  let apply
  try {
    if (inks) apply = inkLayer(file, gltf, new Uint8Array(inks))
  } catch (error) {
    console.warn('Using original eye print', error)
  }
  const select = button => {
    const style = button.dataset.gaze
    apply?.(style)
    for (const option of buttons) setPressed(option, option === button)
    document.querySelector('#printName').textContent = button.textContent
    redraw()
  }
  for (const button of buttons) {
    button.disabled = !apply && button.dataset.gaze !== 'original'
    button.onclick = () => {
      const mask = document.querySelector('#mask')
      if (!mask.classList.contains('active')) mask.click()
      select(button)
    }
  }
  document.querySelector('#printError').hidden = !!apply
  const chosen = apply ? preferred : 'original'
  select(buttons.find(b => b.dataset.gaze === chosen) || buttons.find(b => b.dataset.gaze === 'balanced'))
  return part
}
