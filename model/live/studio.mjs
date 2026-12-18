import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'

// The VRM uses the horizontal paint coordinate for pigment and the vertical
// coordinate for baked visibility. Sample the unshaded row for albedo, then
// apply visibility only to indirect light. Roughness and IOR are independent.
function latex(base, frontSign) {
  const mat = new T.MeshPhysicalMaterial({
    name: base.name, map: base.map, side: base.side, normalMap: base.normalMap,
    normalScale: base.normalScale, color: base.color, metalness: 0,
    ior: 1.52, roughness: .31, specularIntensity: 1
  })
  mat.color.multiplyScalar(.85)
  if (base.name === 'Bicolor') {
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
    mat.defines.SUIT_FRONT = frontSign
  } else {
    mat.roughness = .43
  }
  return mat
}

// Three r180 has no shadow support for LTC lights. The only spotlight in
// this scene is a zero-energy depth probe at the centre of the first panel.
// Use its filtered visibility only on that panel, leaving the fill unblocked.
const lookup = 'rectAreaLight = rectAreaLights[ i ];'
const lights = T.ShaderChunk.lights_fragment_begin.replace(lookup, lookup + `
  #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0 && UNROLLED_LOOP_INDEX == 0
    if (receiveShadow) {
      rectAreaLight.color *= getShadow(spotShadowMap[0],
        spotLightShadows[0].shadowMapSize, spotLightShadows[0].shadowIntensity,
        spotLightShadows[0].shadowBias, spotLightShadows[0].shadowRadius, vSpotLightCoord[0]);
    }
  #endif
`)

// A softer finish on the abdomen and inner sleeves keeps the torso highlights
// broad. Evaluate in the bind pose so the finish follows the suit during motion.
function lightMaterial(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights)
  if (!shader.defines.SUIT_FRONT) return
  shader.vertexShader = 'varying float vPolish;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec3 p = position;
    float chest = smoothstep(1.255,1.322,p.y) * (1.-smoothstep(1.377,1.46,p.y));
    float bib = (1.-smoothstep(.115,.16,abs(p.x))) * smoothstep(.05,.105,p.z*float(SUIT_FRONT));
    vPolish = chest * bib * smoothstep(.009,.044,abs(p.x));
  `)
  shader.fragmentShader = 'varying float vPolish;\n' + shader.fragmentShader.replace(
    '#include <roughnessmap_fragment>', `
    #include <roughnessmap_fragment>
    roughnessFactor += .105 * (1. - vPolish);
  `)
}

export function fitStudioMaterials(root, legacy = false) {
  const replacements = new Map()
  function fit(base) {
    if (replacements.has(base)) return replacements.get(base)
    const rubber = base.name === 'Bicolor' || base.name === 'Hood'
    const mat = rubber ? latex(base, legacy ? -1 : 1) : base
    if (mat.isMeshStandardMaterial) mat.onBeforeCompile = lightMaterial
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
  const probe = pm.fromScene(walls,.04)
  pm.dispose()
  for (const wall of walls.children) {
    wall.geometry.dispose()
    wall.material.dispose()
  }
  return probe
}

export function createStudio(renderer, scene) {
  if (!T.UniformsLib.LTC_FLOAT_1) RectAreaLightUniformsLib.init()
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
  const size = innerWidth < 720 ? 512 : 768
  shadow.shadow.mapSize.set(size,size)
  shadow.shadow.camera.near = .10
  shadow.shadow.bias = -.00065
  shadow.shadow.normalBias = .0022
  shadow.shadow.radius = size / 100
  shadow.shadow.blurSamples = 8
  shadow.shadow.intensity = .72
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.VSMShadowMap
  scene.add(shadow, shadow.target)
  return () => {
    shadow.dispose()
    probe.dispose()
  }
}
