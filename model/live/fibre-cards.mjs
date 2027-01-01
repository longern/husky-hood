// Fiber shading for the tiger's embedded groom. One skinned ribbon per
// clump, with the same root normal on both sides. No shell copies or
// geometry updates on the page thread.
import {DoubleSide,MathUtils,MeshStandardMaterial,MeshStandardNodeMaterial,MeshBasicNodeMaterial,PostProcessing} from 'three/webgpu'
import {Fn,vec3,vec4,uv,texture,vertexColor,normalWorldGeometry,positionWorld,
        cameraPosition,materialColor,vertexStage,pass,renderOutput} from 'three/tsl'
import room from './studio-bake.json' with {type:'json'}
import {fibreTransport} from './fibre-transport.mjs'

function guardHair(base,transport,coverage) {
 const mat=new MeshBasicNodeMaterial({map:base.map,side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 mat.name=base.name
 // The four large panels subtend a wide angle. Evaluate the broad
 // diffuse response at the roots, before sampling individual filaments.
 const light=Fn(()=>{
  const n=normalWorldGeometry
  const eye=cameraPosition.sub(positionWorld).normalize()
  const edge=n.dot(eye).abs().oneMinus().clamp().pow(3)
  const panels=room.panels.map(([,p])=>vec3(...p).sub(positionWorld).normalize())
  const wrap=[.55,.31,.23,.23]
  let light=vec3(.46,.455,.443).add(n.y.mul(.10))
  const direct=panels.map((dir,i)=>n.dot(dir).add(.32).div(1.32).clamp().mul(wrap[i]))
  for(const contribution of direct)light=light.add(contribution)
  const nap=vertexColor().rgb
  const diffuse=transport ? transport.diffuse(nap,light,panels[0],direct[0],edge) : nap.mul(light)
  if(!coverage)return diffuse.add(edge.mul(.057).mul(nap.mul(2).add(.36)))
  // A coarse rough dielectric sheen responds to the whole studio, not
  // just the key. Reserve the reflected fraction before tinting.
  const f0=.04
  const fresnel=edge.mul(.14).add(f0)
  const sky=n.y.mul(.27).add(.63)
  const tint=diffuse.mul(fresnel.oneMinus()).add(fresnel.mul(sky))
                  .add(edge.mul(.1).mul(nap))
  // Fade squat cards into the backing and retain the silhouette.
  const opacity=vertexColor().a
  return vec4(tint,opacity.add(opacity.oneMinus().mul(edge)))
 })
 const color=vertexStage(light())
 mat.colorNode=Fn(()=>{
  const st=uv()
  const mask=texture(base.map,st).bias(coverage?-.28:-1.05)
  // Recover the direction along the bent ribbon from its UV chart.
  // It follows the skinning transform even on a twisted wrist.
  const strand=positionWorld.dFdy().mul(st.x.dFdx()).sub(positionWorld.dFdx().mul(st.x.dFdy()))
  const tangent=strand.mul(strand.dot(strand).max(1e-20).inverseSqrt())
  const view=cameraPosition.sub(positionWorld).normalize()
  const key=vec3(...room.panels[0][1]).sub(positionWorld).normalize()
  const h=view.add(key).normalize()
  const radial=tangent.dot(h).pow2().oneMinus().clamp()
  const lobe=coverage?radial.pow2().pow2().pow2():radial.pow(12)
  const sheen=lobe.mul(normalWorldGeometry.dot(key).mul(.5).add(.5))
  const tint=color.rgb.mul(mask.rgb).add(sheen.mul(coverage?.055:.016))
  if(coverage)return vec4(tint,mask.a.mul(.74).mul(color.a))
  return vec4(tint,mask.a.mul(.74))
 })()
 return mat
}

export function fitFur({patches:bindings,detail:[low,high],transport:settings,undercoat,coverage},anchor) {
 const transport=settings&&fibreTransport(bindings,anchor,settings,coverage)
 const patches=[]
 // Transfer broad fur shadows to the backing, preserving standard PBR
 // lighting, textures, skinning and vertex colours.
 if(transport&&undercoat){
  const fitted=new Map()
  const shade=vertexStage(Fn(()=>transport.lining(vertexColor().rgb))())
  for(const o of undercoat){
   const base=o.material
   if(base.isNodeMaterial)continue
   if(!fitted.has(base)){
    const mat=MeshStandardMaterial.prototype.copy.call(new MeshStandardNodeMaterial(),base)
    mat.colorNode=materialColor.mul(vec4(shade,1))
    fitted.set(base,mat)
   }
   o.material=fitted.get(base)
  }
 }
 const fitted=new Map()
 for(const [o,minimum] of bindings){
  const base=o.material
  if(!fitted.has(base)){
   const mat=guardHair(base,transport,coverage)
   if(transport&&!fitted.size)mat.addEventListener('dispose',transport.dispose)
   fitted.set(base,mat)
  }
  o.material=fitted.get(base)
  o.castShadow=o.receiveShadow=false
  o.renderOrder=1
  if(minimum<1)patches.push({mesh:o.geometry,cards:o.geometry.index.count/6,minimum})
 }
 // Use screen size in physical pixels. Lowering the studio's resolution
 // under load naturally reduces the number of guard hairs too. Keep the
 // finer whisker, eyelid and chin work intact at every distance.
 function groom(pixelsPerMetre){
  const detail=MathUtils.smoothstep(pixelsPerMetre,low,high)
  for(const {mesh,cards,minimum} of patches){
   mesh.setDrawRange(0,6*Math.round(cards*(minimum+(1-minimum)*detail)))
  }
 }
 if(transport)groom.update=transport.update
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
