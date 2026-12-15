import * as T from 'three/webgpu'

// Estimated crown for inspection only. The original GLB and download are untouched.
// Each file starts with two little-endian uint32 grid dimensions, then nine float32
// values per point (position in metres, linear RGB and normal). The edge of the
// fitted patch extends under the existing sidewall to avoid a gap at the join.
function previewDome(g, buffer) {
  const [rows, cols] = new Uint32Array(buffer, 0, 2)
  const patch = new Float32Array(buffer, 8)
  if (rows < 2 || cols < 2 || rows * cols * 9 !== patch.length) {
    throw new Error('Invalid crown grid')
  }
  const {position, normal, color} = g.attributes
  const start = position.count
  const size = start + rows * cols
  const pos = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const nor = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const col = new T.BufferAttribute(new Uint8Array(size * 4), 4, true)
  const keep = new Uint8Array(start)
  const src = g.index.array
  const indices = new Uint32Array(src.length + 6 * (rows - 1) * (cols - 1))
  // Cut both walls around the ear roots in AM-056 coordinates.
  for (let i = 0; i < start; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    keep[i] = Math.abs(z) > .062 || Math.abs(Math.atan2(x, y - .186)) > 75.5 * Math.PI / 180
    pos.setXYZ(i, x, y, z)
    nor.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i))
    col.setXYZW(i, color.getX(i), color.getY(i), color.getZ(i), 1)
  }
  let count = 0
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i], b = src[i+1], c = src[i+2]
    if (!keep[a] && !keep[b] && !keep[c]) continue
    indices[count++] = a
    indices[count++] = b
    indices[count++] = c
  }
  for (let i = 0; i < rows * cols; i++) {
    const j = start + i, k = 9 * i
    pos.setXYZ(j, patch[k], patch[k+1], patch[k+2])
    col.setXYZW(j, patch[k+3], patch[k+4], patch[k+5], 1)
    nor.setXYZ(j, patch[k+6], patch[k+7], patch[k+8])
    if (i % cols === cols - 1 || i >= (rows - 1) * cols) continue
    indices.set([j, j+cols, j+1, j+1, j+cols, j+cols+1], count)
    count += 6
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(new T.BufferAttribute(indices.subarray(0, count), 1))
  geometry.setAttribute('position', pos)
  geometry.setAttribute('normal', nor)
  geometry.setAttribute('color', col)
  return geometry
}

export async function setEarPreview(group, hidden) {
  const layer = group.userData.layers.find(({mesh}) => mesh.name === 'Latex')
  if (!layer) throw new Error('Missing latex shell')
  if (!layer.original) layer.original = layer.mesh.geometry
  if (hidden && !layer.preview) {
    const response = await fetch(group.userData.dome)
    if (!response.ok) throw new Error('Crown file unavailable')
    layer.preview = previewDome(layer.original, await response.arrayBuffer())
  }
  // The translucent depth prepass must have the same silhouette as the color pass.
  layer.mesh.geometry = layer.pass.geometry = hidden ? layer.preview : layer.original
}
