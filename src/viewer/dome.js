import * as T from 'three/webgpu'

// Optional surfaces are small meshes. Keep the original position, normal and
// paint buffers intact. Partition the shell index once per option, into
// [ear triangles | shared body | zipper opening], then switch draw ranges.
function partition(g, start, end, belongs) {
  const src = g.index.array
  let split = start
  for (let i=start; i<end; i+=3) {
    if (!belongs(src[i], src[i+1], src[i+2])) continue
    if (split !== i) {
      for (let k=0; k<3; k++) {
        const old = src[split+k]
        src[split+k] = src[i+k]
        src[i+k] = old
      }
    }
    split += 3
  }
  g.index.needsUpdate = true
  return split
}

// Estimated crown for inspection only. Rows and columns are followed by
// position (metres), linear RGB and normal, all three-component float32s.
function crownPatch(buffer) {
  const [rows, cols] = new Uint32Array(buffer, 0, 2)
  const patch = new Float32Array(buffer, 8)
  if (rows < 2 || cols < 2 || rows * cols * 9 !== patch.length) {
    throw new Error('Invalid crown grid')
  }
  const position = new T.BufferAttribute(new Float32Array(rows*cols*3), 3)
  const normal = new T.BufferAttribute(new Float32Array(rows*cols*3), 3)
  const color = new T.BufferAttribute(new Uint8Array(rows*cols*4), 4, true)
  const indices = new Uint32Array(6 * (rows-1) * (cols-1))
  let count = 0
  for (let i=0; i<rows*cols; i++) {
    const k = 9*i
    position.setXYZ(i, patch[k], patch[k+1], patch[k+2])
    color.setXYZW(i, patch[k+3], patch[k+4], patch[k+5], 1)
    normal.setXYZ(i, patch[k+6], patch[k+7], patch[k+8])
    if (i%cols === cols-1 || i >= (rows-1)*cols) continue
    indices.set([i, i+cols, i+1, i+1, i+cols, i+cols+1], count)
    count += 6
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', position)
  g.setAttribute('normal', normal)
  g.setAttribute('color', color)
  g.setIndex(new T.BufferAttribute(indices, 1))
  return g
}

// Back-S18.bin contains only the changed region. Read its perimeter's exact
// positions, normals and paint from the live GLB to avoid a crack or colour step.
function backPatch(original, buffer) {
  const [vertices, removed, border, count, faces] = new Uint32Array(buffer, 0, 5)
  if (vertices !== original.attributes.position.count || border + count > 65535 ||
      buffer.byteLength !== 20 + (removed+border)*4 + count*28 + faces*6) {
    throw new Error('Rear preview does not match the hood mesh')
  }
  const cut = new Uint8Array(vertices)
  for (const id of new Uint32Array(buffer, 20, removed)) cut[id] = 1
  const rim = new Uint32Array(buffer, 20+removed*4, border)
  let offset = 20 + (removed+border)*4
  const g = new T.BufferGeometry()
  for (const name of ['position','normal','color']) {
    const src = original.attributes[name]
    const stride = src.itemSize, ArrayType = src.array.constructor
    const arr = new ArrayType((border + count)*stride)
    const attr = new T.BufferAttribute(arr, stride, src.normalized)
    for (let i=0; i<border; i++) attr.copyAt(i, src, rim[i])
    const data = new ArrayType(buffer, offset, count*stride)
    arr.set(data, border*stride)
    offset += data.byteLength
    g.setAttribute(name, attr)
  }
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer, offset, faces*3).slice(), 1))
  return {geometry:g, cut}
}

async function readPatch(url, signal) {
  const response = await fetch(url, {signal})
  if (!response.ok) throw new Error('Preview file unavailable')
  return response.arrayBuffer()
}

export function createShellPreview(group, addDepthLayer, assets, signal) {
  const shell = group.getObjectByName('Latex')
  const gear = group.children.filter(part => part.name.startsWith('Zipper'))
  const g = shell.geometry
  let crown, back, start = 0, end = g.index.count
  function attach(geometry) {
    const mesh = new T.Mesh(geometry, shell.material)
    mesh.visible = false
    mesh.receiveShadow = true
    group.userData.layers.push(addDepthLayer(mesh))
    shell.add(mesh)
    return mesh
  }
  return async (hideEars, zipped) => {
    if (hideEars && !crown) {
      crown = attach(crownPatch(await readPatch(assets.dome.url, signal)))
      const p = g.attributes.position
      const ear = new Uint8Array(p.count)
      for (let i=0; i<p.count; i++) {
        ear[i] = Math.abs(p.getZ(i)) <= .062 &&
          Math.abs(Math.atan2(p.getX(i), p.getY(i) - .186)) <= 75.5*Math.PI/180
      }
      start = partition(g, 0, end, (a,b,c) => ear[a] && ear[b] && ear[c])
    }
    if (!zipped && !back) {
      const {geometry, cut} = backPatch(g, await readPatch(assets.back.url, signal))
      back = attach(geometry)
      end = partition(g, start, end, (a,b,c) => !cut[a] && !cut[b] && !cut[c])
    }
    const first = hideEars ? start : 0
    g.setDrawRange(first, (zipped ? g.index.count : end) - first)
    if (crown) crown.visible = hideEars
    if (back) back.visible = !zipped
    for (const part of gear) part.visible = zipped
  }
}
