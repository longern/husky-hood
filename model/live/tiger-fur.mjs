// Fiber shading for the tiger's embedded groom. One skinned ribbon per
// clump, with the same root normal on both sides. No shell copies or
// geometry updates on the page thread.
import {DoubleSide,MathUtils,MeshBasicNodeMaterial,MeshPhysicalNodeMaterial,PostProcessing} from 'three/webgpu'
import {Fn,float,vec3,vec4,uv,texture,vertexColor,normalWorldGeometry,positionWorld,
        cameraPosition,vertexStage,pass,renderOutput} from 'three/tsl'
import {cornealReflection} from './eye-optics.mjs'
import room from './studio-bake.json' with {type:'json'}

export const tigerName='S18 White Tiger • Live'

function guardHair(base) {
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
  for(const [i,dir] of panels.entries()){
   light=light.add(n.dot(dir).add(.32).div(1.32).clamp().mul(wrap[i]))
  }
  const nap=vertexColor().rgb
  const diffuse=nap.mul(light)
  return diffuse.add(edge.mul(.057).mul(nap.mul(2).add(.36)))
 })
 const color=vertexStage(light())
 mat.colorNode=Fn(()=>{
  const st=uv()
  const mask=texture(base.map,st).bias(-1.05)
  // Recover the direction along the bent ribbon from its UV chart.
  // It follows the skinning transform even on a twisted wrist.
  const strand=positionWorld.dFdy().mul(st.x.dFdx()).sub(positionWorld.dFdx().mul(st.x.dFdy()))
  const tangent=strand.mul(strand.dot(strand).max(1e-20).inverseSqrt())
  const view=cameraPosition.sub(positionWorld).normalize()
  const key=vec3(...room.panels[0][1]).sub(positionWorld).normalize()
  const h=view.add(key).normalize()
  const lobe=tangent.dot(h).pow2().oneMinus().clamp().pow(12)
  const sheen=lobe.mul(normalWorldGeometry.dot(key).mul(.5).add(.5))
  const tint=color.mul(mask.rgb).add(sheen.mul(.016))
  return vec4(tint,mask.a.mul(.74))
 })()
 return mat
}

export function fitTiger(root) {
 const fitted=new Map(),patches=[]
 root.traverse(o=>{
  if(o.isMesh&&o.material?.name==='Tiger • Amber iris'&&o.material.map){
   const base=o.material
   const eye=new MeshPhysicalNodeMaterial({map:base.map,roughness:.26,specularIntensity:.55,vertexColors:true})
   // Both lids are opaque meshes in front of the print. Their geometry
   // masks the moving reflection as each eye closes.
   cornealReflection(eye,float(1))
   eye.name=base.name
   o.material=eye
   base.dispose()
  }
  if(!o.isMesh||o.material?.name!=='Tiger • Guard hair'||!o.material.map)return
  const base=o.material
  if(!fitted.has(base))fitted.set(base,guardHair(base))
  o.material=fitted.get(base)
  o.castShadow=o.receiveShadow=false
  o.renderOrder=1
  if(o.userData.tigerGroom&&o.geometry.index){
   const cards=o.geometry.index.count/6
   patches.push({mesh:o.geometry,cards,minimum:o.userData.tigerGroom==='head'?.54:.37})
  }
 })
 for(const base of fitted.keys())base.dispose()
 if(!fitted.size)return
 // Use screen size in physical pixels. Lowering the studio's resolution
 // under load naturally reduces the number of guard hairs too. Keep the
 // finer whisker, eyelid and chin work intact at every distance.
 return pixelsPerMetre=>{
  const detail=MathUtils.smoothstep(pixelsPerMetre,200,940)
  for(const {mesh,cards,minimum} of patches){
   mesh.setDrawRange(0,6*Math.round(cards*(minimum+(1-minimum)*detail)))
  }
 }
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
