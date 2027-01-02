// One skinned ribbon per clump, with the same comb normals on both sides.
// No shell copies or geometry updates on the page thread.
import {DoubleSide,MathUtils,MeshStandardMaterial,MeshStandardNodeMaterial,MeshBasicNodeMaterial,PostProcessing} from 'three/webgpu'
import {Fn,vec4,uv,texture,vertexColor,normalWorldGeometry,positionWorld,
        cameraPosition,materialColor,vertexStage,varyingProperty,pass,renderOutput} from 'three/tsl'
import {fibreTransport} from './fibre-transport.mjs'
import {fibreLight} from './fibre-light.mjs'
import {createPadding} from './fibre-padding.mjs'

function guardHair(base,transport,coverage) {
 const mat=new MeshBasicNodeMaterial({map:base.map,side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 mat.name=base.name
 // The four large panels subtend a wide angle. Evaluate the broad
 // diffuse response at the roots, before sampling individual filaments.
 const reflection=varyingProperty('vec4')
 const light=Fn(()=>{
  const n=normalWorldGeometry
  const eye=cameraPosition.sub(positionWorld).normalize().toVar()
  const facing=n.dot(eye).toVar()
  const edge=facing.abs().oneMinus().clamp().pow(3)
  const {incident,dir,direct,cosine}=fibreLight(n)
  const nap=vertexColor().rgb
  const {diffuse,transmission}=transport ? transport.shade(nap,incident,dir,direct)
    : {diffuse:nap.mul(incident),transmission:1}
  // Occlusion of the key applies to the fibre highlight as well.
  reflection.assign(vec4(eye.add(dir).normalize(),cosine.mul(.5).add(.5).mul(transmission)))
  if(!coverage)return diffuse.add(edge.mul(.057).mul(nap.mul(2).add(.36)))
  // A coarse rough dielectric sheen responds to the whole studio, not
  // just the key. Reserve the reflected fraction before tinting.
  const f0=.04
  const fresnel=edge.mul(.14).add(f0)
  const sky=incident.mul(.46)
  const tint=diffuse.mul(fresnel.oneMinus()).add(fresnel.mul(sky))
                  .add(edge.mul(.17).mul(nap))
  // Fade squat cards into the backing and retain the silhouette.
  const opacity=vertexColor().a
  const facingFade=facing.smoothstep(-.46,.09).mul(.87).add(.13)
  return vec4(tint,opacity.add(opacity.oneMinus().mul(edge)).mul(facingFade))
 })
 const color=vertexStage(light())
 mat.colorNode=Fn(()=>{
  const st=uv()
  const mask=texture(base.map,st).bias(coverage?-.28:-1.05)
  // Recover the direction along the bent ribbon from its UV chart.
  // It follows the skinning transform even on a twisted wrist.
  const strand=positionWorld.dFdy().mul(st.x.dFdx()).sub(positionWorld.dFdx().mul(st.x.dFdy()))
  const tangent=strand.mul(strand.dot(strand).max(1e-20).inverseSqrt())
  const radial=tangent.dot(reflection.xyz).pow2().oneMinus().clamp()
  const lobe=coverage?radial.pow2().pow2().pow2():radial.pow(12)
  const sheen=lobe.mul(reflection.w)
  const tint=color.rgb.mul(mask.rgb).add(sheen.mul(coverage?.055:.016))
  if(coverage)return vec4(tint,mask.a.mul(.74).mul(color.a))
  return vec4(tint,mask.a.mul(.74))
 })()
 return mat
}

export function fitFur({patches:bindings,detail:[low,high],range,transport:settings,undercoat,coverage,padding},anchor) {
 const transport=settings&&fibreTransport(bindings,anchor,settings,coverage)
 const pad=padding&&createPadding(padding)
 let elapsed=0
 const patches=[]
 // Transfer broad fur shadows to the backing, preserving standard PBR
 // lighting, textures, skinning and vertex colours.
 if(transport&&undercoat){
  const fitted=new Map()
  const shade=vertexStage(Fn(()=>transport.lining(vertexColor().rgb))())
  for(const o of undercoat){
   const base=o.material
   if(base.isNodeMaterial)continue
   const key=o===padding?.base?o:base
   if(!fitted.has(key)){
    const mat=MeshStandardMaterial.prototype.copy.call(new MeshStandardNodeMaterial(),base)
    mat.colorNode=materialColor.mul(vec4(shade,1))
    if(o===padding?.base)mat.positionNode=pad.position
    fitted.set(key,mat)
   }
   o.material=fitted.get(key)
  }
 }
 const fitted=new Map()
 for(const [o,minimum] of bindings){
  const base=o.material
  const key=o===padding?.fringe?o:base
  if(!fitted.has(key)){
   const mat=guardHair(base,transport,coverage)
   if(transport&&!fitted.size)mat.addEventListener('dispose',transport.dispose)
   if(o===padding?.fringe){
    mat.positionNode=pad.fringe
    mat.addEventListener('dispose',pad.dispose)
   }
   fitted.set(key,mat)
  }
  o.material=fitted.get(key)
  o.castShadow=o.receiveShadow=false
  o.renderOrder=1
  if(minimum<1)patches.push({mesh:o.geometry,cards:o.geometry.index.count/6,minimum})
 }
 // Use screen size in physical pixels. Lowering the studio's resolution
 // under load naturally reduces the number of guard hairs too. Keep the
 // finer whisker, eyelid and chin work intact at every distance.
 function groom(pixelsPerMetre,dt=0){
  elapsed=dt
  const detail=MathUtils.smoothstep(pixelsPerMetre,low,high)
  for(const {mesh,cards,minimum} of patches){
   const count=6*Math.round(cards*(minimum+(1-minimum)*detail))
   // Add detail behind the outer locks when authored back to front.
   // A partial band must not paint new dark roots over the silhouette.
   mesh.setDrawRange(range==='suffix'?6*cards-count:0,count)
  }
 }
 if(transport)groom.update=backend=>{
  // The scene may be drawn twice in a single pose (preview or shadow).
  if(pad&&elapsed!==undefined)pad.update(elapsed)
  elapsed=undefined
  transport.update(backend)
 }
 return groom
}

// The browser composites the canvas with premultiplied sRGB. The studio
// composes the individual strands in linear light. Applying the transfer
// curve directly to a translucent pixel brightens its fringe against white.
// Replace Three's default output pass, without adding another scene draw.
export function createFurOutput(renderer,scene,camera) {
 const color=pass(scene,camera)
 const raw=color.getTextureNode()
 const straight=vec4(raw.rgb.div(raw.a.max(.00001)),raw.a)
 const display=renderOutput(straight,renderer.toneMapping,renderer.outputColorSpace)
 const post=new PostProcessing(renderer)
 post.outputColorTransform=false
 post.outputNode=vec4(display.rgb.mul(raw.a),raw.a)
 return {
  draw:()=>post.render(),
  dispose(){post.dispose();color.dispose()}
 }
}
