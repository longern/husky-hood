import * as T from 'three/webgpu'
import {positionGeometry, positionView, normalView, uv, texture, smoothstep, Fn, materialColor,
  mix, vec3, vec2, float, uniform, positionWorld, output, vec4, shadow as shadowNode} from 'three/tsl'
import {RectAreaLightTexturesLib} from 'three/addons/lights/RectAreaLightTexturesLib.js'
import {fitEyes} from './eye-optics.mjs'

// Three r180's SkinningNode assigns the skinned normal to tangentLocal.
// Build the tangent frame on the deformed surface instead, using the
// grain UVs (UV1), not the pigment lookup (UV0). Keep seams finite.
function grainNormal(map, scale, frequency=1) {
  const st = uv(map.channel).mul(frequency), n = normalView
  const u = positionView.dFdy().cross(n), v = n.cross(positionView.dFdx())
  const t = u.mul(st.dFdx().x).add(v.mul(st.dFdy().x))
  const b = u.mul(st.dFdx().y).add(v.mul(st.dFdy().y))
  const inv = t.dot(t).max(b.dot(b)).max(1e-20).inverseSqrt()
  const sample = texture(map,st).xyz.mul(2).sub(1)
  const tilt = t.mul(sample.x.mul(scale.x)).add(b.mul(sample.y.mul(scale.y)))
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
// soften light from the fill and the room without additional depth passes.
function contactLighting(root, bone, legacy, shiba) {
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
  function shade(p, isHead) {
    if (isHead) {
      const throat = smoothstep(1.535,1.564,p.y).oneMinus().mul(smoothstep(.01,.068,p.z))
      const under = smoothstep(.036,.124,positionWorld.distance(jaw)).oneMinus().mul(throat)
      const nostril = vec3(p.x.abs(),p.y,p.z).sub(vec3(.011,1.611,shiba?.226:.242)).div(vec3(.009,.012,.010))
      const cavity = smoothstep(.68,1.25,nostril.length()).oneMinus()
      return vec3(.53,.60,.65).mul(under).oneMinus().mul(cavity.mul(-.97).add(1))
    }
    const fold = ({volume})=>smoothstep(.012,.124,positionWorld.distance(volume.xyz)).oneMinus().mul(volume.w)
    const occlusion = fold(arms[0]).add(fold(arms[1]))
    return vec3(.34,.36,.39).mul(occlusion).oneMinus()
  }
  return {update,shade}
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
  if (contact) mat.outputNode = vec4(output.rgb.mul(contact.shade(p,head)),output.a)
  return mat
}

export function fitStudioMaterials(root, legacy = false, portable = false, bone,shiba=false) {
  const replacements = new Map(), surface = surfaceNoise()
  const contact = bone && contactLighting(root,bone,legacy,shiba)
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

// Capture a reflection probe at bust height. The large matte cards have
// feathered edges. The openings in between stand in for black flags.
function room(renderer){
 const room=new T.Scene()
 room.background=new T.Color(.026,.026,.026)
 const cards=[
  [-2.5,.32,.56,.72,2.98,4.8],[-1.61,.22,1.79,.38,2.76,2.15],
  [-1.46,.93,-2.58,1.46,2.95,2.42],
  [1.92,.55,-1.44,.42,3.6,4.85],[2.21,.3,.46,.36,2.6,2.4],
  [1.31,1.15,2.27,1.52,1.,2.6],[.15,-.85,2.81,3.48,.45,1.72],
  [0,-3,0,5.,4.,.34],[0,3,-.1,3.65,1.86,1.46],[.1,.2,-3.,1.25,3.3,1.42]
 ]
 const n=128, data=new Uint8Array(4*n*n)
 const soft=z=>T.MathUtils.smoothstep(z,0,1)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=2*(i+.5)/n-1,y=2*(j+.5)/n-1
    const v=Math.round(255*soft((1-Math.abs(x))*5)*soft((1-Math.abs(y))*4)*Math.exp(-.37*(x*x+y*y)))
    data.set([v,v,v,255],4*(j*n+i))
 }
 const map=new T.DataTexture(data,n,n)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 for(const [x,y,z,w,h,g] of cards){
   const card=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(g,g,g),map}))
   card.position.set(x,y,z);card.lookAt(0,0,0);room.add(card)
 }
 const generator=new T.PMREMGenerator(renderer)
 const probe=generator.fromScene(room,.02,.1,30,{size:128})
 generator.dispose()
 for (const card of room.children){card.geometry.dispose();card.material.dispose()}
 map.dispose()
 return probe
}

// Follow the torso, not head rotation or the camera. A crouch with the
// chest still upright should leave the normal portrait setup alone.
export function followChest(fill,hemi,shadow){
  const p=new T.Vector3()
  let last
  return chest=>{
    let low=0
    if(chest){
      chest.getWorldPosition(p)
      const drop=T.MathUtils.smoothstep(1.313-p.y,.08,.77)
      const forward=T.MathUtils.smoothstep(p.z,.12,1.12)
      low=Math.sqrt(drop*forward)
    }
    if(low===last)return
    last=low
    const mix=(a,b)=>T.MathUtils.lerp(a,b,low)
    fill.position.set(mix(.82,.58),mix(1.91,1.22),mix(.85,2.46))
    fill.lookAt(0,mix(1.79,.64),mix(.04,1.35))
    fill.intensity=mix(4.7,4.55)
    hemi.groundColor.setScalar(mix(1,2.5))
    // Centre the existing shadow map on the lowered figure. Keep the
    // hands inside its border without sacrificing shadow texel density.
    shadow.target.position.set(0,mix(1.12,.61),mix(0,.83))
    shadow.target.updateMatrixWorld()
  }
}

export function createStudio(renderer, scene, width = globalThis.innerWidth) {
  T.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())
  renderer.toneMapping = T.NeutralToneMapping
  // Keep the gray-card exposure fixed as the character turns.
  renderer.toneMappingExposure = .7353125
  const probe = room(renderer)
  scene.environment = probe.texture
  scene.environmentIntensity = .292
  const panel = (name,x,y,z,w,h,power,color,aim) => {
    const light = new T.RectAreaLight(color,power,w,h)
    light.name = name
    light.position.set(x,y,z)
    light.lookAt(0,aim,.04)
    scene.add(light)
    return light
  }
  // Dimensions and positions in metres. The key must remain first.
  const key = panel('Key',-.87,2.36,1.34,.98,1.47,8.55,0xffffff,1.40)
  // Keep the fill close to the face so it falls off across the torso.
  const fill=panel('Fill',.82,1.91,.85,1.07,.76,4.70,0xffffff,1.79)
  // Tall rear strips define the shoulders and sleeves without extra shadows.
  panel('RimRight',1.27,1.42,-.62,.21,2.07,5.20,0xffffff,1.33)
  panel('RimLeft',-1.23,1.42,-.62,.24,2.10,5.45,0xffffff,1.32)
  const hemi=new T.HemisphereLight(0xffffff,0xffffff,.61)
  scene.add(hemi)

  const shadow = new T.SpotLight(0xffffff,0,3.5,.665)
  shadow.name = 'Key visibility'
  shadow.position.copy(key.position)
  shadow.target.position.set(0,1.12,0)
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
  key.shadow = shadow.shadow
  key.shadow.shadowNode = shadowNode(shadow)
  scene.add(shadow.target)
  shadow.updateMatrixWorld()
  return {
    update:followChest(fill,hemi,shadow),
    dispose(){
      shadow.dispose()
      probe.dispose()
    }
  }
}
