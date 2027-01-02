import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import catalog from '../../docs/motions/catalog.json' with {type:'json'}
import {parseVRMA,bindRotations,bindHips} from './vrma.mjs'
import {createTabletop} from './quadruped.mjs'
import {aimHead} from './face-motion.mjs'
import {footSupport} from './flex.mjs'
import {limitPawFlexion} from './hand-motion.mjs'

const sides=[['left',1],['right',-1]]
function group(name){
 if(name==='head'||name==='neck'||name==='jaw'||name.endsWith('Eye'))return 'head'
 if(/Leg|Foot|Toes/.test(name))return 'legs'
 for(const [side] of sides)if(name.startsWith(side))return side+'Arm'
 return 'torso'
}

// Bind normalized tracks to a skeleton once. Nothing here depends on the
// character name or a particular source rig's node names.
function bind(clip,rig,config,rest){
 const {bone}=rig
 const rotate=bindRotations(clip,bone),move=bindHips(clip,bone('hips'),rest)
 const {mask,head,quietArms}=config
 const acrobatic=config.floor==='contacts'
 const q=new Quaternion(),add=new Quaternion(),swing=new Euler()
 const arms=sides.filter(([side])=>!mask||mask.includes(side+'Arm'))
 const parts=new Map()
 for(const name of Object.keys(rig.vrm.humanoid.normalizedHumanBones))parts.set(name,group(name))
 function apply(layer,motion){
  const {time,weight,quiet}=layer
  const values=motion.head.expressions
  const additive=head==='add'
  const armWeight=quietArms?1-(quiet??0):1
  const active=(name,w)=>{
   const part=parts.get(name)
   if(part==='head')return additive||(motion.live&&!acrobatic)?0:w
   if(mask&&!mask.includes(part))return 0
   return part.endsWith('Arm')?armWeight*w:w
  }
  rotate(time,weight,active)
  if(!mask)move?.(time,weight)
  if(!motion.live){
   if(config.face==='replace'){
    for(const key in values)values[key]*=1-weight
   }
   clip.face(time,values,weight)
  }
  else if(acrobatic){
   // On a spin or inversion, follow the neck in the dancer's frame.
   // A world-facing gaze can twist the head through 180 degrees.
   const {pitch=0,yaw=0,roll=0}=motion.head
   q.setFromEuler(swing.set(pitch,yaw,roll,'YXZ'))
   bone('head').quaternion.multiply(add.identity().slerp(q,.45*weight))
  }else if(!mask||mask.includes('torso')){
   q.identity()
   for(const key of ['hips','spine','chest','upperChest']){
    const joint=bone(key)
    if(joint)q.multiply(joint.quaternion)
   }
   aimHead(bone,motion.head,motion.follow,q)
  }
  if(additive)for(const name of ['neck','head']){
   const track=clip.rotations.get(name)
   if(track)(bone(name)??bone('head')).quaternion.multiply(q.identity().slerp(add.fromArray(track.evaluate(time)),weight))
  }
  if(rig.mitt&&armWeight)for(const [side,s] of arms){
   if(acrobatic){
    limitPawFlexion(bone,side,true)
    continue
   }
   const wrist=bone(side+'Hand')
   const track=clip.rotations.get(side+'Hand')
   if(!track)continue
   // Neutral mitts face down in the bind pose. Reorient only the relaxed
   // part of the wrist, leaving explicit palm cues free to rotate.
   const relaxed=MathUtils.smoothstep(-track.evaluate(time)[0],.1,.51)
   wrist.rotateX(1.41*weight*armWeight*relaxed)
   // Thick padded paws need a wider arc before the head-contact
   // solver runs. Preserve the clip's clavicle and the wrist cue.
   if(config.play&&config.play!=='base'){
    const clavicle=bone(side+'Shoulder').quaternion
    const upper=bone(side+'UpperArm'),lower=bone(side+'LowerArm')
    const bend=2*Math.atan2(Math.abs(lower.quaternion.y),Math.abs(lower.quaternion.w))
    const open=weight*MathUtils.smoothstep(bend,.245,1.68)
    swing.setFromQuaternion(q.multiplyQuaternions(clavicle,upper.quaternion),'ZYX')
    swing.y+=s*.31*open
    swing.x-=.31*open
    upper.quaternion.setFromEuler(swing).premultiply(q.copy(clavicle).invert())
    lower.rotateY(s*.12*open)
   }
   limitPawFlexion(bone,side,true)
  }
 }
 return {apply,config}
}

// Clip samples and GPU materials have different lifetimes. Keep decoded
// tracks across avatar switches, and refit contact only on first use.
export function motionClips(){
 const clips=new Map()
 let bound,rig,ground,clearFloor,lastLocal,rest
 function attach(next){
  bound=new Map()
  rig=next
  rest=rig.bone('hips').position.clone()
  for(const [id,clip] of clips){
   const config=catalog[id]
   if(config.floor!=='palms')bound.set(id,bind(clip,rig,config,rest))
  }
  const {bone}=rig
  const feet=sides.map(([side])=>bone(side+'Foot'))
  const support=footSupport(!!rig.garment||!!rig.sole,[],rig.sole,bone)
  const height=()=>Math.min(...feet.map(support))
  const floor=height()
  // Matching hip heights does not match femur/shin proportions. Remove
  // common ankle travel during a planted squat, preserving stance width.
  const hips=bone('hips'),left=new Vector3(),right=new Vector3()
  const midpoint=()=>{
   feet[0].getWorldPosition(left)
   feet[1].getWorldPosition(right)
   return left.lerp(right,.5)
  }
  const anchor=midpoint().clone()
  ground=weight=>{
   const shift=midpoint().sub(anchor).multiplyScalar(weight)
   shift.y=height()-floor
   hips.getWorldPosition(right).sub(shift)
   hips.position.copy(hips.parent.worldToLocal(right))
  }
  // A floor routine can transfer weight to either palm or forearm. Keep
  // the recorded jumps and only lift the root to clear the lowest contact.
  const contacts=[]
  const scale=(hips.getWorldPosition(left).y-floor)/.915
  for(const [side] of sides){
   const add=(name,radius)=>{
    const joint=bone(side+name)
    if(joint)contacts.push({joint,radius:radius*scale})
   }
   add('Hand',rig.mitt?.075:.042)
   add('LowerArm',.055)
   add('LowerLeg',rig.mitt?.15:.069)
   for(const finger of ['Thumb','Index','Middle','Ring','Little'])add(finger+'Distal',rig.mitt?.038:.012)
  }
  clearFloor=weight=>{
   let y=height()
   for(const {joint,radius} of contacts)y=Math.min(y,joint.getWorldPosition(left).y-radius)
   if(y>=floor)return
   hips.getWorldPosition(right).y+=(floor-y)*weight
   hips.position.copy(hips.parent.worldToLocal(right))
  }
 }
 async function install({id,data}){
  const clip=clips.get(id)??await parseVRMA(data)
  const config=catalog[id]??{}
  const duration=clip.duration||1
  if(!bound.has(id)){
   if(config.floor==='palms'){
    const calibrate=()=>createTabletop(rig,clip)
    const plant=rig.measureSkin?rig.measureSkin(calibrate):calibrate()
    bound.set(id,{plant,config})
   }else bound.set(id,bind(clip,rig,config,rest))
   if(catalog[id])clips.set(id,clip)
   else lastLocal=id
  }
  return {duration,frame:bound.get(id).plant?.frame}
 }
 function apply(motion,harness=false){
  const {priorClip,baseClip,action,tabletop}=motion
  for(const id of bound.keys())if(!catalog[id]&&id!==action?.id&&id!==lastLocal)bound.delete(id)
  const base=bound.get(baseClip?.id),cue=bound.get(action?.id)
  if(priorClip)bound.get(priorClip.id)?.apply(priorClip,motion)
  base?.apply(baseClip,motion)
  if(cue?.plant){
   cue.plant(tabletop,motion.head)
   return
  }
  cue?.apply(action,motion)
  if(!base&&!cue)return
  // A local clip may contain jumps or locomotion. Only pin feet
  // for catalogue entries that declare the constraint.
  const body=cue&&!cue.config.mask?cue:base
  if(body?.config.floor==='feet')ground(motion.live?action.weight:1)
  // The upright arm solver would pull a supporting arm off the floor.
  else if(body?.config.floor==='contacts'){
   clearFloor(action.weight)
   return
  }
  if(rig.fitArm.fromClip){
   for(const [side,s] of sides){
    const weight=rig.fitArm.fromClip(side,s,harness?.021:0)
    const mesh=rig.garment,index=mesh?.morphTargetDictionary[side+'Axilla']
    if(index!==undefined)mesh.morphTargetInfluences[index]=weight
   }
   rig.fitArm.separate()
  }
 }
 return {attach,install,apply}
}
