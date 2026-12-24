import {Bone,Quaternion,Euler,Vector3,MathUtils} from 'three'
import {footSupport} from './flex.mjs'
import {poseArm} from './elbow.js'
import {measurePlant,plantViews} from './plant-contacts.mjs'

// In normalized humanoid space, radians. Crouch, roll onto the
// toes, reach forward and transfer weight to both knees and palms.
// time, thigh (world), knee, foot (world), pelvis, upper chest,
// upper arm swing, reach, elbow, palm plant
const keys=[
 [0,    0,   0,    0,    0,    0,    1.303,-.093,.245,0],
 [.25, .54, .92,  .00,  .25,  .31,  1.15,  .18, .58, .02],
 [.50, .98,1.92,  .39,  .51,  .52,  1.06,  .57, .67, .22],
 [.60, .86,2.04,  .73,  .68,  .69,  1.09,  .81, .63, .46],
 [.73, .36,2.05, 1.49,  .95,  .99,  1.18, 1.00, .58, .81],
 [.82, .217,2.05,1.70,  1.14, 1.105, 1.27, 1.04, .45, .93],
 [.90, .185,2.03,1.715, 1.26, 1.15,  1.34, 1.05, .34, .98],
 [1,   .11,1.952,1.715,1.40, 1.195, 1.38, 1.045,.28, 1]
]
const sides=[['left',1],['right',-1]]
// Digit, spread, flexion. Let the different length fingers share the floor.
const fingers=[['Index',.105,.164],['Middle',.024,.136],['Ring',-.058,.153],['Little',-.16,.21]]
export const transferEnd=.24
const {smoothstep,lerp}=MathUtils

function sample(t,out){
 let j=1
 while(j<keys.length-1&&keys[j][0]<t)j++
 const a=keys[j-1],b=keys[j],pre=keys[j-2],post=keys[j+1]
 const step=b[0]-a[0],u=(t-a[0])/step
 for(let k=1;k<a.length;k++){
  const m=pre?(b[k]-pre[k])/(b[0]-pre[0]):0
  const n=post?(post[k]-a[k])/(post[0]-a[0]):0
  out[k]=lerp(a[k],b[k],u*u*(3-2*u))+step*u*(1-u)*(m*(1-u)-n*u)
 }
}

// Work in a meter-scale +Z-forward T pose. The VRM root may itself be
// rotated (notably VRM 0.x); never bake that transform into a joint.
function stageBones(rig){
 const inverse=rig.bone('hips').parent.matrixWorld.clone().invert()
 const pairs=Object.entries(rig.vrm.humanoid.normalizedHumanBones)
 const copies=new Map(),byName={}
 for(const [name,{node}] of pairs){
  const copy=byName[name]=new Bone()
  node.getWorldPosition(copy.position)
  copies.set(node,copy)
 }
 for(const [node,copy] of copies){
  const parent=copies.get(node.parent)
  if(!parent)continue
  copy.position.sub(node.parent.getWorldPosition(new Vector3()))
  parent.add(copy)
 }
 return {bone:name=>byName[name],joints:[...copies],inverse}
}

export function createTabletop(rig){
 rig.reset()
 const {bone,joints,inverse}=stageBones(rig)
 const hips=bone('hips'),v=new Vector3(),q=new Quaternion(),target=new Quaternion(),e=new Euler()
 const rest=hips.position.clone(),prior=new Vector3(),pose=[]
 const feet=sides.map(([side])=>bone(side+'Foot'))
 const neck=bone('neck'),chestBone=bone('chest')||bone('spine'),upper=bone('upperChest')||chestBone
 const wrist=bone('leftHand'),kneeBone=bone('leftLowerLeg')
 const parent=rig.bone('hips').parent.matrixWorld
 const headRest=bone('head').getWorldPosition(new Vector3())
 const neutral={pitch:0,yaw:0,roll:0}
 let footOffset=0,tilt=0,pitch=.063
 function apply(t,head){
  for(const [,copy] of joints)copy.quaternion.identity()
  sample(t,pose)
  const [,thigh,knee,,pelvis,angle,down,reach,bend,plant]=pose
  const load=smoothstep(t,.67,1)
  const foot=Math.max(0,pose[3])+footOffset*load
  const chest=angle+tilt*load
  hips.position.copy(rest)
  hips.rotation.x=pelvis
  const arch=smoothstep(t,.48,1)
  bone('spine').rotation.x=(chest-pelvis)*.48-.02*arch
  chestBone.rotation.x+=(chest-pelvis)*.32+.095*arch
  upper.rotation.x+=(chest-pelvis)*.20-.075*arch
  const nod=chest-1.14*Math.tanh(chest/1.14)+head.pitch*.52
  neck?.rotation.set(-.45*chest,head.yaw*.23,head.roll*.18,'YXZ')
  bone('head').rotation.set(nod-(neck?.55:1)*chest-.24*arch,head.yaw*(neck?.55:.78),head.roll*(neck?.46:.64),'YXZ')
  for(const [side,s] of sides){
   bone(side+'UpperLeg').rotation.set(-thigh-pelvis,0,s*.052*smoothstep(t,0,.6),'XZY')
   bone(side+'LowerLeg').rotation.x=knee
   bone(side+'Foot').rotation.x=foot-knee+thigh
   poseArm(bone,side,s,down,reach+tilt*load,bend,0,0,0,1-smoothstep(t,0,.35),0)
   const hand=bone(side+'Hand')
   if(rig.mitt)hand.rotateX(1.41)
   target.setFromEuler(e.set(0,-s*1.49,-s*lerp(.063,pitch,load),'YXZ'))
   target.premultiply(hand.parent.getWorldQuaternion(q).invert())
   hand.quaternion.slerp(target,plant)
   for(const [digit,fan,flex] of fingers){
    bone(side+digit+'Proximal')?.rotation.set(0,-s*fan,-s*flex)
   }
   bone(side+'ThumbMetacarpal')?.rotation.set(0,-s*.19,s*.005)
  }
  return foot
 }
 function write(){
  for(const [node,copy] of joints)node.quaternion.copy(copy.quaternion)
  rig.bone('hips').position.copy(hips.position).applyMatrix4(inverse)
 }
 // Probe the pose at the end of the transfer, then fit the same
 // normalized motion to the shape of this avatar. Neither the name
 // of the model nor the presence of optional finger bones is a gate.
 apply(1,neutral)
 write()
 rig.update(0)
 rig.vrm.scene.updateMatrixWorld(true)
 const {samples,radius,slope,depth}=measurePlant(rig,bone)
 const support=footSupport(true,[],samples)
 const floor=()=>Math.min(support(feet[0],0),support(feet[1],1))
 const minY=joint=>joint.getWorldPosition(v).y
 function solve(adjust,error,lo,hi){
  for(let i=0;i<14;i++){
   const x=(lo+hi)*.5
   adjust(x)
   if(error()>0)lo=x
   else hi=x
  }
 }
 // With the knee on the floor, roll the ankle until the front of
 // the boot touches. Lean the trunk until the palm reaches the same
 // plane, adjusting arm reach to keep the forearm over its support.
 const kneeFloor=minY(kneeBone)-radius
 const planted=feet[0].rotation.x
 solve(x=>feet[0].rotation.x=planted+x,()=>kneeFloor-support(feet[0],0),-.24,.74)
 footOffset=feet[0].rotation.x-planted
 pitch=slope
 // If unusually short boots cannot reach the floor with the knee,
 // keep the knee above ground rather than lowering it through the floor.
 const base=()=>Math.min(kneeFloor,floor())
 solve(x=>{tilt=x;apply(1,neutral)},()=>minY(wrist)-depth-base(),-.45,.28)
 const top=rig.frame?.top??headRest.y*1.19
 const length=top-(rig.frame?.bottom??0)
 const ear=top-headRest.y
 const head=bone('head').getWorldPosition(new Vector3())
 const ankle=feet[0].getWorldPosition(new Vector3())
 const front=Math.max(...samples.map(a=>a[2]))*.001
 const heel=Math.max(...samples.map(a=>-a[1]))*.001
 const clearance=Math.min(base(),minY(wrist)-depth)
 const shift=front+heel*Math.sin(pose[3]+footOffset)-front*Math.cos(pose[3]+footOffset)-ankle.z
 hips.position.z+=shift
 hips.position.y-=clearance
 write()
 rig.update(0)
 rig.vrm.scene.updateMatrixWorld(true)
 rig.vrm.springBoneManager?.reset()
 const views=plantViews(rig.vrm.scene,(head.z+ankle.z)*.5+shift,length)
 const frame={height:length,ear,y:head.y-clearance,z:head.z+shift,views}
 rig.reset()
 rig.update(0)
 rig.vrm.scene.updateMatrixWorld(true)
 rig.vrm.springBoneManager?.reset()

 function play(t,head){
  const blend=smoothstep(t,0,transferEnd)
  const foot=apply(t,head)
  hips.position.z+=front+heel*Math.sin(foot)-front*Math.cos(foot)-feet[0].getWorldPosition(v).z
  if(blend<1){
   prior.copy(rig.bone('hips').position).applyMatrix4(parent)
   hips.position.lerp(prior,1-blend)
   for(const [node,copy] of joints)copy.quaternion.slerp(node.quaternion,1-blend)
  }
  const ground=floor()
  const contact=Math.min(ground,minY(kneeBone)-radius,minY(wrist)-depth)
  hips.position.y+=lerp(.002,.00095,pose[9])-lerp(ground,contact,smoothstep(t,.7,1))
  write()
 }
 play.frame=frame
 return play
}
