import {Bone,Quaternion,Euler,Vector3,MathUtils} from 'three'
import {footSupport} from './flex.mjs'
import {bindHips,bindRotations} from './vrma.mjs'
import {measurePlant,plantViews} from './plant-contacts.mjs'

const sides=[['left',1],['right',-1]]
export const transferEnd=.24
const {smoothstep,lerp}=MathUtils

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

export function createTabletop(rig,clip){
 rig.reset()
 rig.vrm.scene.updateMatrixWorld(true)
 const {bone,joints,inverse}=stageBones(rig)
 const hips=bone('hips'),v=new Vector3(),q=new Quaternion(),target=new Quaternion(),e=new Euler()
 const rest=hips.position.clone(),prior=new Vector3()
 const sample=bindRotations(clip,bone),position=bindHips(clip,hips)
 const feet=sides.map(([side])=>bone(side+'Foot'))
 const neck=bone('neck')
 const wrist=bone('leftHand'),kneeBone=bone('leftLowerLeg')
 const parent=rig.bone('hips').parent.matrixWorld
 const headRest=bone('head').getWorldPosition(new Vector3())
 const neutral={pitch:0,yaw:0,roll:0}
 // Sample the authored transfer first. Solve only the correction relative
 // to that pose, so the same clip works on different arm and boot lengths.
 const torso=[bone('spine'),bone('chest'),bone('upperChest')].filter(Boolean)
 let footOffset=0,tilt=0,pitch
 function apply(t,head){
  for(const [,copy] of joints)copy.quaternion.identity()
  hips.position.copy(rest)
  sample(t*clip.duration)
  position?.(t*clip.duration,1)
  const load=smoothstep(t,.67,1)
  for(const joint of torso)joint.rotateX(tilt*load/torso.length)
  neck?.rotateX(-.45*tilt*load)
  bone('head').rotateX(-(neck?.55:1)*tilt*load)
  if(neck){
   e.setFromQuaternion(neck.quaternion,'YXZ')
   neck.rotation.set(e.x,e.y+.23*head.yaw,e.z+.18*head.roll,'YXZ')
  }
  e.setFromQuaternion(bone('head').quaternion,'YXZ')
  bone('head').rotation.set(e.x+head.pitch*.52,e.y+head.yaw*(neck?.55:.78),e.z+head.roll*(neck?.46:.64),'YXZ')
  for(const [side,s] of sides){
   bone(side+'Foot').rotateX(footOffset*load)
   const arm=bone(side+'UpperArm'),hand=bone(side+'Hand')
   if(rig.mitt)hand.rotateX(1.41*(1-load))
   if(!load)continue
   // Keep the forearm above its support while changing trunk tilt.
   arm.parent.getWorldQuaternion(q)
   target.setFromEuler(e.set(-tilt*load,0,0)).multiply(q).premultiply(q.invert())
   arm.quaternion.premultiply(target)
   if(pitch!==undefined){
    target.setFromEuler(e.set(0,-s*1.49,-s*pitch,'YXZ'))
    target.premultiply(hand.parent.getWorldQuaternion(q).invert())
    hand.quaternion.slerp(target,load)
   }
  }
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
 const support=footSupport(true,[],samples,bone)
 const floor=()=>Math.min(support(feet[0],0),support(feet[1],1))
 const minY=joint=>joint.getWorldPosition(v).y
 function solve(adjust,error,lo,hi){
  for(let i=0;i<21;i++){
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
 const shift=toeShift()
 function toeShift(){
  const foot=e.setFromQuaternion(feet[0].getWorldQuaternion(q),'XYZ').x
  return front+heel*Math.sin(foot)-front*Math.cos(foot)-feet[0].getWorldPosition(v).z
 }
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
  apply(t,head)
  hips.position.z+=blend*toeShift()
  if(blend<1){
   prior.copy(rig.bone('hips').position).applyMatrix4(parent)
   hips.position.lerp(prior,1-blend)
   for(const [node,copy] of joints)copy.quaternion.slerp(node.quaternion,1-blend)
  }
  const ground=floor()
  const contact=Math.min(ground,minY(kneeBone)-radius,minY(wrist)-depth)
  hips.position.y+=lerp(.002,.00093,smoothstep(t,.45,.9))-lerp(ground,contact,smoothstep(t,.7,1))
  write()
 }
 play.frame=frame
 return play
}
