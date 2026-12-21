import * as T from 'three/webgpu'
import {positionGeometry, positionView, normalView, uv, texture, smoothstep, shadow as shadowNode} from 'three/tsl'
import {RectAreaLightTexturesLib} from 'three/addons/lights/RectAreaLightTexturesLib.js'

// Three r180's SkinningNode assigns the skinned normal to tangentLocal.
// Build the tangent frame on the deformed surface instead, using the
// grain UVs (UV1), not the pigment lookup (UV0). Keep seams finite.
function grainNormal(map, scale) {
  const st = uv(map.channel), n = normalView
  const u = positionView.dFdy().cross(n), v = n.cross(positionView.dFdx())
  const t = u.mul(st.dFdx().x).add(v.mul(st.dFdy().x))
  const b = u.mul(st.dFdx().y).add(v.mul(st.dFdy().y))
  const inv = t.dot(t).max(b.dot(b)).max(1e-20).inverseSqrt()
  const sample = texture(map,st).xyz.mul(2).sub(1)
  const tilt = t.mul(sample.x.mul(scale.x)).add(b.mul(sample.y.mul(scale.y)))
  return n.mul(sample.z).add(tilt.mul(inv)).normalize()
}

// The VRM uses the horizontal paint coordinate for pigment and the vertical
// coordinate for baked visibility. Sample the unshaded row for albedo, then
// apply visibility only to indirect light. Roughness and IOR are independent.
function latex(base, frontSign, portable) {
  const mat = new T.MeshPhysicalNodeMaterial({
    name: base.name, map: base.map, side: base.side, normalMap: base.normalMap,
    normalScale: base.normalScale, color: base.color, metalness: 0,
    ior: 1.52, roughness: .31, specularIntensity: 1
  })
  if (base.normalMap) mat.normalNode = grainNormal(base.normalMap, base.normalScale)
  // The new file includes both the pigment scale and the visibility map.
  // Keep the normal workaround above even with embedded PBR textures.
  if (portable) {
    mat.aoMap = base.aoMap
    mat.roughness = base.roughness
  } else {
    mat.color.multiplyScalar(.85)
  }
  if (!portable && base.name === 'Bicolor') {
    mat.map.repeat.y = 0
    mat.map.offset.y = 1 - .5 / mat.map.image.height
    const samples = new Uint8Array(64)
    for (let i=0; i<samples.length; i++) {
      const visibility = i / (samples.length-1)
      samples[i] = Math.round(255 * (.045 + .955 * visibility ** 1.7))
    }
    const ao = new T.DataTexture(samples, 1, samples.length, T.RedFormat)
    ao.magFilter = ao.minFilter = T.LinearFilter
    ao.needsUpdate = true
    mat.aoMap = ao
  }
  if (base.name === 'Bicolor') {
    // Evaluate the finish in bind space before morphing and skinning.
    const p=positionGeometry, x=p.x.abs()
    const chest=smoothstep(1.255,1.322,p.y).mul(smoothstep(1.377,1.46,p.y).oneMinus())
    const bib=smoothstep(.115,.16,x).oneMinus().mul(smoothstep(.05,.105,p.z.mul(frontSign)))
    const polish=chest.mul(bib).mul(smoothstep(.009,.044,x))
    mat.roughnessNode=polish.oneMinus().mul(.105).add(.31)
  } else {
    mat.roughness = .43
  }
  return mat
}

export function fitStudioMaterials(root, legacy = false, portable = false) {
  const replacements = new Map()
  function fit(base) {
    if (replacements.has(base)) return replacements.get(base)
    const rubber = base.name === 'Bicolor' || base.name === 'Hood'
    const mat = rubber ? latex(base, legacy ? -1 : 1, portable) : base
    replacements.set(base, mat)
    return mat
  }
  root.traverse(mesh => {
    if (!mesh.isMesh) return
    mesh.castShadow = mesh.receiveShadow = true
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fit) : fit(mesh.material)
  })
  for (const [base,mat] of replacements) if (mat !== base) base.dispose()
}

// The reflections of the studio walls are stored in a linear HDR probe.
// The softboxes themselves are finite lights, evaluated at the moving surface.
function room(renderer) {
  const walls = new T.Scene()
  for (const [x,y,z,w,h,power] of [
    [-1.9,1.45,2.45,1.8,2.65,5.1],[1.95,1.9,2.35,1.5,2.5,4.6],
    [-1.2,1.8,-1.9,.8,2.1,6],[-.2,1.5,-3,1.96,1.74,3.1],[0,3,-.5,3,1,2.2]
  ]) {
    const wall = new T.Mesh(new T.PlaneGeometry(w,h),
      new T.MeshBasicMaterial({color:new T.Color(power,power,power)}))
    wall.position.set(x,y,z)
    wall.lookAt(0,0,0)
    walls.add(wall)
  }
  const pm = new T.PMREMGenerator(renderer)
  const probe = pm.fromScene(walls,.04,.1,100,{size:128})
  pm.dispose()
  for (const wall of walls.children) {
    wall.geometry.dispose()
    wall.material.dispose()
  }
  return probe
}

export function createStudio(renderer, scene, width = globalThis.innerWidth) {
  T.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = .985
  const probe = room(renderer)
  scene.environment = probe.texture
  scene.environmentIntensity = .33
  const panel = (name,x,y,z,w,h,power,color,aim) => {
    const light = new T.RectAreaLight(color,power,w,h)
    light.name = name
    light.position.set(x,y,z)
    light.lookAt(0,aim,.14)
    scene.add(light)
    return light
  }
  // Dimensions and positions in metres. The key must remain first.
  const key = panel('Key',0,1.97,.765,.33,.237,21,0xffffff,1.34)
  panel('Fill',-1.13,1.53,1.24,.85,1.22,1.6,0xf8f7ff,1.16)
  panel('Rim',1.10,1.92,-.82,.45,1.54,3.9,0xf1f4ff,1.24)
  const bounce = new T.DirectionalLight(0xf4f4ff,.41)
  bounce.position.set(-.3,-1.05,2)
  scene.add(bounce, new T.HemisphereLight(0xfcfdff,0xfff6ef,1.60))

  const shadow = new T.SpotLight(0xffffff,0,3.5,Math.PI/3)
  shadow.name = 'Key visibility'
  shadow.position.copy(key.position)
  shadow.target.position.set(0,1.34,.14)
  shadow.castShadow = true
  const size = width < 720 ? 512 : 768
  shadow.shadow.mapSize.set(size,size)
  shadow.shadow.camera.coordinateSystem = renderer.coordinateSystem
  shadow.shadow.camera.near = .10
  shadow.shadow.bias = -.00065
  shadow.shadow.normalBias = .0022
  shadow.shadow.radius = size / 167
  shadow.shadow.intensity = .72
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // The key is an LTC panel. Give only that panel the visibility
  // computed from a perspective depth probe at its centre.
  key.castShadow = true
  key.shadow = shadow.shadow
  key.shadow.shadowNode = shadowNode(shadow)
  scene.add(shadow.target)
  shadow.updateMatrixWorld()
  return () => {
    shadow.dispose()
    probe.dispose()
  }
}
