// Low-frequency transport for skinned hair cards. Positions and palette come
// from the groom, independent of the current draw range, camera and clip.
import {Data3DTexture,LinearFilter,MathUtils,Matrix4,Mesh,Vector3} from 'three/webgpu'
import {normalWorldGeometry,positionWorld,texture3D,uniform,vec3} from 'three/tsl'

const size=32, plane=size*size, samples=4096
const strides=[0,1,size,size+1,plane,plane+1,plane+size,plane+size+1]

// Stratify on the full index buffer, never on the current draw range.
// Projected area accounts for different length/width distributions.
function representatives(patches,scale,coverage){
 const total=patches.reduce((sum,[o])=>sum+o.geometry.index.count/3,0)
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),groups=[]
 let seed=7481
 for(const [mesh] of patches){
  const {index,attributes:{position,color,skinWeight,skinIndex}}=mesh.geometry
  const {bones,boneInverses}=mesh.skeleton
  const poses=new Map()
  const triangles=index.count/3
  if(!triangles)continue
  const count=Math.min(triangles,Math.ceil(samples*triangles/total))
  // Store compact probes. Only the small patches with morph targets
  // ever need to revisit the VRM's vertex arrays after binding.
  const step=triangles/count,points=new Float32Array(3*count)
  const dye=new Float32Array(4*count),blend=new Float32Array(8*count)
  const morphs=mesh.morphTargetInfluences?.slice(),vertices=morphs&&new Uint32Array(count)
  let used=0
  for(let i=0;i<count;i++){
   seed=seed*16807%2147483647
   const j=3*Math.floor((i+seed/2147483647)*step)
   const first=index.getX(j),second=index.getX(j+1),third=index.getX(j+2)
   a.fromBufferAttribute(position,first)
   b.fromBufferAttribute(position,second).sub(a)
   c.fromBufferAttribute(position,third).sub(a)
   const area=b.cross(c).length()*.5*step*scale*scale
   if(!(area>0&&Number.isFinite(area)))continue
   const v=index.getX(j+seed%3)
   let n=0
   for(let k=0;k<4;k++){
    const w=skinWeight.getComponent(v,k),joint=skinIndex.getComponent(v,k)
    if(!(w>0&&bones[joint]))continue
    if(!poses.has(joint))poses.set(joint,{
     slot:poses.size,pose:bones[joint].matrixWorld,rest:new Matrix4().multiplyMatrices(boneInverses[joint],mesh.bindMatrix),
     matrix:new Matrix4()
    })
    blend[8*used+n++]=poses.get(joint).slot
    blend[8*used+n++]=w
   }
   if(!n)continue
   const mass=Math.min(3,area*.215)*(coverage?MathUtils.clamp(color.getW(v),0,1):1)
   a.fromBufferAttribute(position,v).toArray(points,used*3)
   if(vertices)vertices[used]=v
   dye[4*used]=mass*MathUtils.clamp(color.getX(v),0,1)
   dye[4*used+1]=mass*MathUtils.clamp(color.getY(v),0,1)
   dye[4*used+2]=mass*MathUtils.clamp(color.getZ(v),0,1)
   dye[4*used+3]=mass
   used++
  }
  groups.push({mesh,used,points,dye,blend,poses:[...poses.values()],morphs,vertices})
 }
 return groups
}

// One RGBA8 texture per character. RGB holds premultiplied reflectance,
// alpha is opacity. The unoccupied border samples as open space.
export function createFibreVolume(patches,anchor,span,coverage=false){
 const scale=size/span
 const cloud=representatives(patches,scale,coverage)
 const field=new Float32Array(4*size*plane)
 const data=new Uint8Array(field.length)
 const volume=new Data3DTexture(data,size,size,size)
 volume.minFilter=volume.magFilter=LinearFilter
 const centre=uniform(new Vector3()),p=new Vector3(),tmp=new Matrix4(),outer=new Matrix4()
 let ready=false
 // Do this after the scene has propagated the current pose. Cache the
 // complete skinning transform per joint, not per card or sample.
 function update(backend){
  p.setFromMatrixPosition(anchor.matrixWorld)
  let moved=!ready||!p.equals(centre.value)
  centre.value.copy(p)
  for(const {mesh,poses,morphs,points,vertices,used} of cloud){
   outer.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse)
   for(const {pose,rest,matrix} of poses){
    tmp.multiplyMatrices(outer,pose).multiply(rest)
    if(!matrix.equals(tmp)){matrix.copy(tmp);moved=true}
   }
   if(morphs){
    const weights=mesh.morphTargetInfluences
    if(ready&&morphs.every((w,i)=>w===weights[i]))continue
    for(let i=0;i<morphs.length;i++)morphs[i]=weights[i]
    for(let i=0;i<used;i++)Mesh.prototype.getVertexPosition.call(mesh,vertices[i],p).toArray(points,3*i)
    moved=true
   }
  }
  if(!moved)return
  ready=true
  field.fill(0)
  for(const {poses,used,points,dye,blend} of cloud)for(let i=0;i<used;i++){
   const a=points[i*3],b=points[i*3+1],c=points[i*3+2]
   let X=0,Y=0,Z=0
   for(let j=i*8;j<i*8+8;j+=2){
    const w=blend[j+1]
    if(!w)break
    const m=poses[blend[j]].matrix.elements
    X+=w*(m[0]*a+m[4]*b+m[8]*c+m[12])
    Y+=w*(m[1]*a+m[5]*b+m[9]*c+m[13])
    Z+=w*(m[2]*a+m[6]*b+m[10]*c+m[14])
   }
   p.set(X,Y,Z).sub(centre.value).multiplyScalar(scale).addScalar((size-1)*.5)
   const x=Math.floor(p.x),y=Math.floor(p.y),z=Math.floor(p.z)
   if(x<1||x>=size-2||y<1||y>=size-2||z<1||z>=size-2)continue
   const f=p.x-x,g=p.y-y,h=p.z-z,base=x+y*size+z*plane
   // A moving limb leaves the grid gradually at its outermost cell.
   const fade=Math.min(1,p.x-1,p.y-1,p.z-1,size-2-p.x,size-2-p.y,size-2-p.z)
   for(let k=0;k<8;k++){
    const j=(base+strides[k])*4
    const w=fade*(k&1?f:1-f)*(k&2?g:1-g)*(k&4?h:1-h)
    field[j]+=dye[i*4]*w
    field[j+1]+=dye[i*4+1]*w
    field[j+2]+=dye[i*4+2]*w
    field[j+3]+=dye[i*4+3]*w
   }
  }
  // Bound optical depth with 1 - exp(-tau), approximating exp(tau) by
  // 1 + tau + tau²/2. Dividing opacity by tau also normalizes the dye.
  data.fill(0)
  for(let j=0;j<field.length;j+=4){
   const tau=field[j+3]
   if(!tau)continue
   const s=255*(1+.5*tau)/(1+tau*(1+.5*tau))
   data[j]=field[j]*s+.5
   data[j+1]=field[j+1]*s+.5
   data[j+2]=field[j+2]*s+.5
   data[j+3]=tau*s+.5
  }
  // Three r180's normal Data3DTexture upload issues one write per slice.
  // Reuse its allocation after the first upload. A contiguous WebGPU
  // write copies the complete field without a CPU/GPU round trip.
  const target=backend?.isWebGPUBackend&&backend.has(volume)&&backend.get(volume).texture
  if(target?.dimension==='3d'&&target.width===size&&target.depthOrArrayLayers===size){
   backend.device.queue.writeTexture({texture:target},data,{bytesPerRow:4*size,rowsPerImage:size},[size,size,size])
  }else volume.needsUpdate=true
 }

 return {update,volume,centre}
}

export function fibreTransport(patches,anchor,{span,occlusion,scatter},coverage){
 const {update,volume,centre}=createFibreVolume(patches,anchor,span,coverage)
 function shade(nap,light,key,direct){
  const n=normalWorldGeometry
  const st=positionWorld.sub(centre).div(span).add(.5).toVar()
  const near=texture3D(volume,st.add(n.mul(1.1/size))).level(0).toVar()
  const ray=texture3D(volume,st.add(n.mul(.63/size)).add(key.mul(2.14/size))).level(0).toVar()
  // Broad studio light is blocked by close contacts. Attenuate the
  // directional part separately to preserve grazing fill around a fold.
  // The backing already includes a static root shadow. Roll off the
  // faint tail of the footprint before accumulating extra occlusion.
  const density=near.a.sub(.09).div(.91).clamp().toVar()
  const blocked=density.mul(density.add(.55)).mul(occlusion*.64).toVar()
  const shadow=ray.a.mul(.95*occlusion).toVar()
  const incident=light.sub(direct.mul(shadow)).toVar()
  const visible=incident.mul(blocked.oneMinus()).toVar()
  const transmission=shadow.oneMinus().mul(blocked.oneMinus())
  if(!scatter)return {diffuse:nap.mul(visible),transmission}
  // Each collision sends at most half the energy back into the coat.
  // With a local fibre density d, the repeated series q + q² + ...
  // stays bounded by 1 and naturally vanishes in empty space.
  const q=nap.clamp().sqrt().mul(density).mul(.36).add(near.rgb.mul(.14)).toVar()
  const gain=q.div(q.oneMinus()).mul(scatter)
  // Only redirected light can return. The last flight back to the
  // surface must still escape the layer above the scattering event.
  const returnPath=blocked.mul(-.65).add(1)
  const diffuse=nap.mul(visible.add(light.sub(visible).mul(gain).mul(returnPath)))
  return {diffuse,transmission}
 }
 function lining(nap){
  const st=positionWorld.sub(centre).div(span).add(.5)
  const local=texture3D(volume,st.add(normalWorldGeometry.mul(1.24/size))).level(0).toVar()
  const lost=local.a.mul(local.a).mul(occlusion*.87)
  const fill=local.rgb.mul(.095).add(lost.mul(.32)).mul(nap.clamp().sqrt()).mul(scatter)
  return vec3(lost.oneMinus()).add(fill)
 }
 return {update,shade,lining,dispose:()=>volume.dispose()}
}
