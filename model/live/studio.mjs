import * as T from 'three/webgpu'
import {positionGeometry, positionView, normalView, uv, texture, smoothstep, Fn, materialColor,
  mix, vec4, vec3, vec2, float, uniform, positionWorld, materialAO, cameraViewMatrix, shadow as shadowNode} from 'three/tsl'
import {RectAreaLightTexturesLib} from 'three/addons/lights/RectAreaLightTexturesLib.js'
import {lightRoom,studioLights,studioEnvironment} from './studio-light.mjs'
import {fitEyes,sheetAperture} from './eye-optics.mjs'
import {capsuleVisibility,lightSurface,studioFilter} from './panel-visibility.mjs'

// Three r180's SkinningNode assigns the skinned normal to tangentLocal.
// Build the tangent frame on the deformed surface instead, using the
// UVs used by the normal map. Keep seams finite.
function grainNormal(map, scale, frequency=1) {
  const st = uv(map.channel).mul(frequency), n = normalView
  const u = positionView.dFdy().cross(n), v = n.cross(positionView.dFdx())
  const t = u.mul(st.dFdx().x).add(v.mul(st.dFdy().x))
  const b = u.mul(st.dFdx().y).add(v.mul(st.dFdy().y))
  const inv = t.dot(t).max(b.dot(b)).max(1e-20).inverseSqrt()
  const sample = texture(map,st).xyz.mul(2).sub(1)
  const slope = sample.xy.mul(vec2(scale.x,scale.y))
  const tilt = t.mul(slope.x).add(b.mul(slope.y))
  return n.mul(sample.z).add(tilt.mul(inv)).normalize()
}

// Two repeatable bands of filtered noise, shared by the paint and finish.
function surfaceNoise(){
 const N=128,data=new Uint8Array(N*N*2)
 let seed=203
 const rng=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const grids=[4,8,16,32,64,128].map(n=>{
   const q=Array.from({length:n*n},()=>rng()-.5)
   return (x,y)=>{
    const a=x*n/N,b=y*n/N,i=Math.floor(a),j=Math.floor(b),u=T.MathUtils.smoothstep(a-i,0,1),v=T.MathUtils.smoothstep(b-j,0,1)
    const at=(x,y)=>q[x%n+n*(y%n)]
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v
   }
 })
 for(let i=0;i<N*N;i++){
   const s=grids.map(f=>f(i%N,Math.floor(i/N)))
   data[2*i]=255*T.MathUtils.clamp(.5+.56*s[0]+.4*s[1]+.26*s[2]+.14*s[3],0,1)
   data[2*i+1]=255*T.MathUtils.clamp(.5+.38*s[3]+.42*s[4]+.62*s[5],0,1)
 }
 const tex=new T.DataTexture(data,N,N,T.RGFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
 return tex
}

// World units here correspond to the measured suit in metres.
// Apply edge variation to the mid-values of the paint, leaving the
// interior of the white patches, dark hood, mouth and nose alone.
function sprayEdge(pigment,noise,isHead,p){
 const u=vec2(p.x.add(p.z.mul(.735)),p.y.sub(p.z.mul(.49)))
 const v=vec2(p.z.sub(p.y.mul(.48)),p.y.add(p.x.mul(.57)))
 const a=texture(noise,u.mul(14.7)).rg.sub(.5)
 const b=texture(noise,v.mul(7.6)).rg.sub(.5)
 const c=texture(noise,uv(1).mul(.414)).rg.sub(.5)
 const t=smoothstep(.082,.61,pigment.g)
 const transition=t.mul(t.oneMinus()).mul(4)
 const paint=isHead?smoothstep(.172,.22,p.z).oneMinus().mul(smoothstep(1.583,1.662,p.y)).mul(smoothstep(1.763,1.805,p.y).oneMinus()):float(.48)
 const noiseAmount=a.r.mul(.107).add(a.g.mul(.046)).add(b.r.mul(.082)).add(b.g.mul(.039)).add(c.g.mul(.065))
 const density=t.sub(.5).mul(.155).add(noiseAmount)
 const amount=paint.mul(transition).mul(density)
 return pigment.add(amount.mul(vec3(1.01,.94,.865))).max(.002)
}

// S18 contact estimates in metres, evaluated after the expression and bone
// drivers. A single shadow map covers the key. These short-range terms also
// attenuate indirect light from the room without additional depth passes.
function contactLighting(root, bone, legacy) {
  // After rotateVRM0 the normalized bones still face -Z in their local frame.
  const sign = legacy ? -1 : 1
  const head = bone('head'), chest = bone('upperChest')
  const hood = root.getObjectByName('Hood')
  const weights = ['jaw25','jaw50','jaw75','open'].map(k=>hood?.morphTargetDictionary?.[k])
  const jaw = uniform(new T.Vector3())
  const arms = ['left','right'].map((side,i)=>({
    upper:bone(side+'UpperArm'), lower:bone(side+'LowerArm'),
    side:i ? -1 : 1, volume:uniform(new T.Vector4())
  }))
  const centre = new T.Vector3(), elbow = new T.Vector3(), flank = new T.Vector3()
  function update() {
    let open = 0
    for (let i=0; i<weights.length; i++)
      open += (hood?.morphTargetInfluences?.[weights[i]] ?? 0) * (i+1)/4
    head.localToWorld(jaw.value.set(0,-.037-.035*open,sign*(.11-.014*open)))
    for (const {upper,lower,side,volume} of arms) {
      upper.getWorldPosition(centre).lerp(lower.getWorldPosition(elbow),.36)
      chest.localToWorld(flank.set(sign*side*.127,-.009,sign*.004))
      const close = 1 - T.MathUtils.smoothstep(centre.distanceTo(flank),.086,.19)
      centre.lerp(flank,.58)
      volume.value.set(centre.x,centre.y,centre.z,close)
    }
  }
  const throat = p=>smoothstep(1.535,1.564,p.y).oneMinus().mul(smoothstep(.01,.068,p.z))
  function visibility(p, isHead) {
    if (isHead) {
      const under = smoothstep(.036,.124,positionWorld.distance(jaw)).oneMinus().mul(throat(p))
      return under.mul(.82).oneMinus()
    }
    const fold = ({volume})=>smoothstep(.012,.124,positionWorld.distance(volume.xyz)).oneMinus().mul(volume.w)
    const occlusion = fold(arms[0]).add(fold(arms[1]))
    const floor=smoothstep(.004,.092,positionWorld.y).oneMinus()
    return occlusion.mul(.78).oneMinus().mul(floor.mul(.62).oneMinus())
  }
  // The movable jaw can also screen the fill. Estimate its angular extent
  // from the throat against each panel without a second depth pass.
  function throatLighting(p) {
    const toJaw = cameraViewMatrix.mul(vec4(jaw,1)).xyz.sub(positionView)
    const extent = throat(p).mul(smoothstep(.064,.15,toJaw.length()).oneMinus())
    const model = new T.PhysicalLightingModel()
    const direct = model.directRectArea
    model.directRectArea = function(args,builder){
      const ray = args.lightPosition.sub(positionView).normalize()
      const distance = toJaw.dot(ray)
      const radial = toJaw.sub(ray.mul(distance)).length()
      const cover = smoothstep(.012,.109,radial).oneMinus().mul(smoothstep(-.02,.031,distance))
      const visibility = extent.mul(cover).mul(.76).oneMinus()
      direct.call(this,{...args,lightColor:args.lightColor.mul(visibility)},builder)
    }
    return model
  }
  return {update,visibility,throatLighting}
}

// The VRM uses the horizontal paint coordinate for pigment and the vertical
// coordinate for baked visibility. Sample the unshaded row for albedo, then
// apply visibility only to indirect light. Roughness and IOR are independent.
function latex(base, frontSign, portable, surface, contact, shiba) {
  const mat = new T.MeshPhysicalNodeMaterial({
    name: base.name, map: base.map, side: base.side, normalMap: base.normalMap,
    normalScale: base.normalScale, color: base.color, metalness: 0,
    ior: 1.52, roughness: .31, specularIntensity: 1
  })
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
  const head = base.name === 'Hood'
  const p = positionGeometry.mul(vec3(frontSign,1,frontSign))
  const white = smoothstep(.09,.57,materialColor.g)
  const nose = head ? smoothstep(shiba?.212:.225,shiba?.227:.244,p.z).mul(smoothstep(.026,.06,materialColor.r).oneMinus()) : float(0)
  // Coating, grain and paint stay in bind space when the character moves.
  const fine = texture(surface,uv(1).mul(head ? .286 : .345)).rg.sub(.5)
  const medium = texture(surface,uv(1).mul(.127)).rg.sub(.5)
  const broad = texture(surface,uv(1).mul(.048)).r.sub(.5)
  const finish = head ? mix(float(.36),float(.47),white) : mix(float(.302),float(.359),white)
  const matte = head ? mix(float(.056),float(.022),white).mul(nose.oneMinus()) : mix(float(.051),float(.009),white)
  mat.roughnessNode = mix(finish,float(.268),nose)
    .add(fine.r.mul(.045)).add(fine.g.mul(.094))
    .add(medium.r.mul(.062)).add(medium.g.mul(.034)).sub(head ? .022 : .008)
    .add(broad.mul(.041)).add(matte).clamp(.185,.62)
  // Balance the warm whites in linear space before lighting. The suit
  // pigment is warmer than the hood, so it needs a slightly larger lift.
  const pale = smoothstep(.075,.53,materialColor.g)
  const lift = head ? vec3(.065,.107,.146) : vec3(.092,.139,.185)
  mat.colorNode = sprayEdge(materialColor.rgb,surface,head,p).mul(lift.mul(pale).add(1))
  if (base.normalMap) {
    const scale = nose.mul(1.1).add(head ? .88 : 1.28).mul(1.24*.91)
    const grain = grainNormal(base.normalMap,base.normalScale)
    const ripple = grainNormal(base.normalMap,base.normalScale,.212)
    mat.normalNode = mix(normalView,grain,scale).add(ripple.sub(normalView).mul(head ? .41 : .57)).normalize()
  }
  // Limit hard-edged shadowing from the point sample of the key on the
  // hood. The jaw volume supplies the softer contact across the throat.
  if (head) mat.receivedShadowNode = Fn(([shadow])=>shadow.mul(.58).add(.42))
  mat.setupEnvironment=studioEnvironment
  // Contact reduces the available bounce. Let the physical lighting
  // model handle specular occlusion without blacking out direct lights.
  if (contact) {
    const ao = mat.aoMap ? materialAO : float(1)
    mat.aoNode = ao.mul(contact.visibility(p,head))
    if (head) {
      mat.setupLightingModel = ()=>contact.throatLighting(p)
      const nostril = vec3(p.x.abs(),p.y,p.z).sub(vec3(.011,1.611,shiba?.226:.242)).div(vec3(.009,.012,.010))
      const cavity = smoothstep(.68,1.25,nostril.length()).oneMinus()
      mat.colorNode = mat.colorNode.mul(cavity.mul(-.97).add(1))
      mat.aoNode = mat.aoNode.mul(cavity.mul(-.95).add(1))
    }
  }
  return mat
}

// Fit to S18's rest sections, in metres. Proximity follows the skeleton
// continuously, including imported motions and independent arm movement.
function movingSurfaces(bone){
  const endpoints=[],segments=[]
  function point(name,r,x=0,y=0,z=0){
    const node=uniform(new T.Vector4(0,0,0,r))
    endpoints.push({node,joint:bone(name),offset:new T.Vector3(x,y,z)})
    return node
  }
  for(const [side,s] of [['left',1],['right',-1]]){
    segments.push([point(side+'UpperArm',.062),point(side+'LowerArm',.048)])
    segments.push([point('chest',.102,s*.044,-.05,-.006),point('upperChest',.105,s*.071,.036,.021)])
    segments.push([point(side+'UpperLeg',.091),point(side+'LowerLeg',.061)])
  }
  const q=new T.Vector3()
  function update(){
    for(const {node,joint,offset} of endpoints){
      joint.localToWorld(q.copy(offset))
      node.value.set(q.x,q.y,q.z,node.value.w)
    }
  }
  return {visible:capsuleVisibility(segments,.104),update}
}

// Use the embedded PBR maps directly. Combine the persistent visibility
// and moving occluders conservatively so the same fold is not shaded twice.
function fitPBR(root,bone){
  const aperture=sheetAperture(root,bone?.('head'))
  const limbs=movingSurfaces(bone)
  const replacements=new Map()
  function fit(base,mesh){
    if(replacements.has(base))return replacements.get(base)
    const mat=new T.MeshStandardNodeMaterial()
    for(const key of ['name','color','map','side','roughness','metalness','normalMap','normalScale',
      'aoMap','aoMapIntensity','roughnessMap','metalnessMap'])mat[key]=base[key]
    let access=mat.aoMap?materialAO:null
    if(mat.normalMap)mat.normalNode=grainNormal(mat.normalMap,mat.normalScale)
    if(mesh===aperture?.eyes){
      access=access?access.mul(aperture.visible):aperture.visible
      mat.addEventListener('dispose',aperture.dispose)
    }
    if(mesh.name==='Suit'&&access)access=access.min(limbs.visible)
    lightSurface(mat,access)
    replacements.set(base,mat)
    return mat
  }
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.castShadow=mesh.receiveShadow=true
    mesh.material=fit(mesh.material,mesh)
  })
  for(const base of replacements.keys())base.dispose()
  return ()=>{aperture?.update();limbs.update()}
}

export function fitStudioMaterials(root, legacy = false, portable = false, bone, {shiba=false,embedded=false}={}) {
  if(embedded)return fitPBR(root,bone)
  const replacements = new Map(), surface = surfaceNoise()
  const contact = bone && contactLighting(root,bone,legacy)
  function fit(base) {
    if (replacements.has(base)) return replacements.get(base)
    const rubber = base.name === 'Bicolor' || base.name === 'Hood'
    const mat = rubber ? latex(base, legacy ? -1 : 1, portable, surface, contact, shiba) : base
    replacements.set(base, mat)
    return mat
  }
  root.traverse(mesh => {
    if (!mesh.isMesh) return
    mesh.castShadow = mesh.receiveShadow = true
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fit) : fit(mesh.material)
  })
  for (const [base,mat] of replacements) if (mat !== base) base.dispose()
  // This shared texture is referenced only by nodes, outside the VRM texture list.
  const owner = [...replacements].find(([base,mat])=>base !== mat)?.[1]
  owner?.addEventListener('dispose',()=>surface.dispose())
  const updateEyes = bone && fitEyes(root,bone('head'),legacy,shiba)
  return () => {
    contact?.update()
    updateEyes?.()
  }
}

export function createStudio(renderer, scene, width = globalThis.innerWidth) {
  T.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())
  renderer.toneMapping = T.NeutralToneMapping
  // Keep the gray-card exposure fixed as the character turns.
  renderer.toneMappingExposure = .79
  const disposeRoom=lightRoom(renderer,scene)
  const {key,shadow}=studioLights(scene)
  shadow.castShadow = true
  const size = width < 720 ? 512 : 768
  shadow.shadow.mapSize.set(size,size)
  shadow.shadow.camera.coordinateSystem = renderer.coordinateSystem
  shadow.shadow.camera.near = .10
  shadow.shadow.bias = -.00065
  shadow.shadow.normalBias = .0031
  shadow.shadow.radius = size / 190
  shadow.shadow.intensity = .74
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // The key is an LTC panel. Give only that panel the visibility
  // computed from a perspective depth probe at its centre.
  key.castShadow = true
  shadow.shadow.filterNode = studioFilter
  key.shadow = shadow.shadow
  key.shadow.shadowNode = shadowNode(shadow)
  // MToon consumes directional and ambient light. Its contours and flat
  // colours are authored in the VRM. Restore the room when swapping out.
  const lamps = scene.children.filter(n=>n.isLight)
  const {environment} = scene
  const {toneMapping,toneMappingExposure} = renderer
  const ink = new T.Group()
  let active = false
  return {
    illustration(enabled){
      if (enabled === active) return
      if (enabled && !ink.children.length) {
        const sun = new T.DirectionalLight(0xffffff,2.28)
        sun.position.set(-2,4,3)
        ink.add(sun,new T.AmbientLight(0xffffff,.84))
        scene.add(ink)
      }
      for (const lamp of lamps) lamp.visible = !enabled
      ink.visible = enabled
      scene.environment = enabled ? null : environment
      renderer.toneMapping = enabled ? T.NoToneMapping : toneMapping
      renderer.toneMappingExposure = enabled ? 1 : toneMappingExposure
      renderer.shadowMap.enabled = !enabled
      active = enabled
    },
    dispose(){
      shadow.dispose()
      disposeRoom()
    }
  }
}
