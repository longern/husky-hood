import {Vector3,Quaternion} from 'three'

// Sample the fitted silhouette once in each full-body camera direction.
// A tail can extend far to one side of the hips even on a symmetric rig.
export function plantViews(scene,centre,height){
 const views=[.51,.79].map(yaw=>({yaw,c:Math.cos(yaw),s:Math.sin(yaw),lo:0,hi:0}))
 const p=new Vector3()
 scene.traverseVisible(mesh=>{
  if(!mesh.isMesh||mesh.material.transparent)return
  const n=mesh.geometry.attributes.position.count,step=Math.ceil(n/512)
  for(let i=0;i<n;i+=step){
   mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
   for(const v of views){
    const x=v.c*p.x-v.s*(p.z-centre)
    v.lo=Math.min(v.lo,x)
    v.hi=Math.max(v.hi,x)
   }
  }
 })
 return views.map(({yaw,c,s,lo,hi})=>{
  const offset=(hi+lo)*.5
  return {yaw,x:c*offset,z:centre-s*offset,width:Math.max(height*.62,hi-lo+height*.135)}
 })
}

// Sample a neutral plant once, before the GPU takes ownership of the
// avatar's vertex buffers. Only the rig's own opaque skins can carry load.
// The returned contact data is in normalized space, not mesh coordinates.
export function measurePlant(rig,bone){
 const {vrm}=rig
 const raw=name=>vrm.humanoid.getRawBoneNode('left'+name)
 const ids=new Map([[raw('UpperLeg'),1],[raw('LowerLeg'),1]])
 raw('Foot').traverse(o=>ids.set(o,2))
 raw('Hand').traverse(o=>ids.set(o,3))
 const vec=new Vector3()
 const pivot=name=>bone('left'+name).getWorldPosition(new Vector3())
 const knee=pivot('LowerLeg'),wrist=pivot('Hand'),ankle=pivot('Foot')
 const reach=pivot('LowerArm').distanceTo(wrist),leg=pivot('UpperLeg').distanceTo(knee)
 const local=name=>bone('left'+name).getWorldQuaternion(new Quaternion()).invert()
 const ankleAxis=local('Foot'),wristAxis=local('Hand')
 let radius=0
 const sole=[],palm=[]
 vrm.scene.traverseVisible(mesh=>{
  if(!mesh.isSkinnedMesh||mesh.material.transparent)return
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const groups=mesh.skeleton.bones.map(node=>ids.get(node)||0)
  if(!groups.some(Boolean))return
  for(let i=0;i<position.count;i++){
   // glTF does not require the strongest influence to come first.
   let slot=0,weight=skinWeight.getX(i)
   if(weight<.5)for(let k=1;k<4;k++){
    const w=skinWeight.getComponent(i,k)
    if(w>weight){slot=k;weight=w}
   }
   const joint=groups[skinIndex.getComponent(i,slot)]
   if(!joint||joint===2&&rig.sole)continue
   mesh.getVertexPosition(i,vec).applyMatrix4(mesh.matrixWorld)
   if(joint===1){
    if(vec.distanceToSquared(knee)<(.74*leg)**2)radius=Math.max(radius,knee.y-vec.y)
   }else if(joint===2){
    vec.sub(ankle).applyQuaternion(ankleAxis)
    if(vec.lengthSq()<(1.58*leg)**2)sole.push(vec.clone())
   }else{
    vec.sub(wrist).applyQuaternion(wristAxis)
    if(vec.x>0&&vec.x<1.15*reach&&Math.abs(vec.z)<.7*reach&&Math.abs(vec.y)<.61*reach)palm.push([vec.x,-vec.y])
   }
  }
 })
 const samples=rig.sole??hull(sole,leg)
 const contact=handPlane(palm,reach)
 return {samples,radius:radius||.19*leg,...contact}
}

// Retain the extreme points of the rolling sole. The same samples are
// used on each frame without reading the skin back from the GPU.
function hull(vertices,leg){
 if(!vertices.length)return [[0,-leg*210,leg*480],[0,-leg*214,-leg*115],[0,-leg*102,leg*535]]
 const points=new Set()
 for(let i=-3;i<=50;i++){
  const a=i*.055,s=Math.sin(a),c=Math.cos(a)
  let best=Infinity,contact
  for(const p of vertices){
   const h=p.y*c-p.z*s
   if(h<best){best=h;contact=p}
  }
  if(contact)points.add(contact)
 }
 return Array.from(points,p=>[p.x*1000,p.y*1000,p.z*1000])
}

// Find the tangent shared by the heel of the hand and the finger pads.
function handPlane(points,reach){
 if(!points.length)return {slope:.06,depth:.16*reach}
 let middle=0
 for(const [x] of points)middle=Math.max(middle,.47*x)
 let lo=-.17,hi=.19,heel,tips,slope
 for(let j=0;j<11;j++){
  slope=(lo+hi)/2
  const s=Math.sin(slope),c=Math.cos(slope)
  heel=tips=0
  for(const [x,d] of points){
   const height=s*x+c*d
   if(x<middle)heel=Math.max(heel,height)
   else tips=Math.max(tips,height)
  }
  if(tips<heel)lo=slope
  else hi=slope
 }
 return {slope,depth:Math.max(heel,tips)}
}
