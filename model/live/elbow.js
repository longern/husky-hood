import * as T from 'three'
import elbow from './elbow-poses.json' with {type:'json'}

const {smoothstep,clamp}=T.MathUtils
const maxBend=elbow.offset+T.MathUtils.degToRad(elbow.profiles.Elbow125[0])
const roll=new T.Quaternion(),axis=new T.Vector3(1,0,0)

// Shared by the gallery, idle motion and the pose regression test.
export const relaxedArm={swing:1.303,lift:-.093,flex:.245}

// The broad axillary fold and the local contact patch compress together
// as the sleeve presses past rest. Ease into a linear response centred
// on the relaxed pose, calibrated on the posed S18 triangle surfaces.
export function axillaCompression(down){
 // Integrate a slope ramp over the first .006 rad. Both patches still
 // carry 38% of their displacement at the 1.36 rad adduction limit.
 const travel=down-relaxedArm.swing
 const u=clamp((travel+.003)/.006,0,1)
 return Math.max(0,1-10.8*u*(travel+.003*(1-u)))
}

export function axillaWeight(down,forward){
 return smoothstep(down,1.04,1.295)*axillaCompression(down)
        *(1-.76*smoothstep(forward,-.093,.115))*(1-smoothstep(forward,.28,.7))
}

// Retarget measured directions to the S17b bind vectors (in mm). The
// elbow is 25 mm above and 31 mm in front of the shoulder in the T pose.
// The wrist sits 15 mm behind it. Ignoring these offsets biases every
// reach and subtracts about 11 degrees from the visible elbow bend.
export function trackedArm({swing,lift,turn,flex,up},s18=true){
 if(!s18)return {swing:swing-.075,lift,turn,flex,up}
 const bend=flex+Math.atan2(31,241)+Math.atan2(15,242)
 const roll=clamp(turn,-1.15,1.45)*smoothstep(flex,.18,.60)
 const y=25*Math.cos(roll)+31*Math.sin(roll)
 const z=31*Math.cos(roll)-25*Math.sin(roll)
 const f=clamp(lift-Math.atan2(z,241),-.47,1.20)
 const lateral=241*Math.cos(f)-z*Math.sin(f)
 const down=swing+Math.atan2(y,lateral)-.075
 return {swing:clamp(down,-1.30,1.36),lift:f,turn:roll,flex:bend,up}
}

// The HM08 flexor surface faces +Z. Rotate the humerus into the measured
// plane, flex around its local Y hinge, then unwind that roll at the palm.
// Blend out axial rotation when near straight, where the plane is noisy.
export function poseArm(bone,side,sign,down,forward,angle,plane,up,wave,rest=0,measuredTurn=0,clavicles){
 const upper=bone(side+'UpperArm'),fore=bone(side+'LowerArm'),hand=bone(side+'Hand')
 // The calibration samples describe visible flexion. Allow the bind
 // offset before easing into the last contact pose.
 const soft=maxBend-.12
 const bend=angle<soft?angle:soft+.12*Math.tanh((angle-soft)/.12)
 // Share the swing with the clavicle as the arm rises or reaches
 // forward. Remove its rotation from the local humerus to preserve aim.
 const shoulder=bone(side+'Shoulder')
 const tilt=down+.075
 const elevation=Math.acos(Math.sin(tilt)*Math.cos(forward))
 const lift=.55*smoothstep(elevation,.5,2.8)
 const reach=.32*forward
 // A bent wrist above the elbow needs less humeral roll near the
 // torso, especially when the upper arm already points forward.
 const limit=1.415-.75*smoothstep(tilt,.7,1.4)-.72*smoothstep(-tilt,.10,1.05)
 const turn=(limit-.53*smoothstep(forward,.38,1.15)*smoothstep(tilt,.05,1.1))
             *plane*smoothstep(bend,.1,.68)+measuredTurn
 // Let the clavicle settle when hanging. Release this depression
 // progressively as the arm lifts or rolls to clear the ribcage.
 const settle=.185*(1-smoothstep(elevation,.28,1.12))*(1-smoothstep(Math.abs(turn),.035,.44))
 // Blend measured shoulder motion before cancelling it on the humerus.
 // The existing arm-rise model already supplies scapular lift overhead.
 const i=sign===1?0:2
 const shrug=(clavicles?.[i]??0)*(1-smoothstep(elevation,.8,2.6))
 const protract=(clavicles?.[i+1]??0)*(1-smoothstep(Math.abs(forward),.25,1.2))
 shoulder?.rotation.set(0,-sign*(reach+protract),sign*(lift-settle-.075+shrug),'ZYX')
 upper.rotation.set(-turn,-sign*forward,-sign*tilt,'ZYX')
 if(shoulder)upper.quaternion.premultiply(roll.copy(shoulder.quaternion).invert())
 // A small carrying angle keeps the relaxed forearm clear of the hip.
 // Fade this out whenever a tracked arm or a gesture takes over.
 fore.rotation.set(0,-sign*bend,sign*.2*rest,'ZYX')
 hand.rotation.set(-(1.18+up*.11),sign*.154*(1-up),sign*(wave-.055))
 hand.quaternion.premultiply(roll.setFromAxisAngle(axis,turn))
}


// Test a swept forearm and palm against the moving chest, waist, hip and thigh
// sections. Radii include the thickness of the S17b sleeve, in metres.
// The solver is stateless: no accumulated offsets when tracking resumes.
export function createArmDriver(bone,setArm,profile){
 const sections=profile.torso
  .map(([name,r])=>({joint:bone(name),r,centre:new T.Vector3()}))
 const thigh=[.18,.38,.61,.82].map(t=>({t,centre:new T.Vector3(),r:profile.thigh}))
 const envelope=sections.concat(thigh)
 // Head-local swept volumes cover the skull, snout and both ear tips.
 const hood=profile.head
  .map(([x,y,z,r])=>({point:new T.Vector3(x,y,z),centre:new T.Vector3(),r}))
 const tips=['Thumb','Index','Middle','Ring','Little']
 const [carpus,sleeve,tip,glove]=profile.hand
 const fingers=new T.Vector3(),mid=new T.Vector3()
 const elbow=new T.Vector3(),arm=new T.Vector3(),offset=new T.Vector3()
 const wrist=new T.Vector3(),palm=new T.Vector3()
 function clearance(start,dir,centre,r,base,max){
  offset.subVectors(centre,start)
  const t=clamp(offset.dot(dir)/dir.lengthSq(),0,max)
  return (r-offset.addScaledVector(dir,-t).length())/(base+t*dir.length())
 }
 function reachLimit(point,r){
  let gap=Infinity
  for(const h of hood)gap=Math.min(gap,point.distanceTo(h.centre)-h.r-r)
  return gap
 }
 const pair=[{},{}]
 function fit(side,s,down,forward,bend,plane,up,wave,rest,turn=0,wristPose,clavicles,clearanceMargin=0){
  const record=pair[s===1?0:1]
  record.aim=wristPose
  record.high=smoothstep(-down,-.12,.26)
  // Leave scapular rotation free. Only ease the last degrees of axial
  // roll when the proximal sleeve is pressed against the flank.
  turn-=.205*smoothstep(turn,1.12,1.45)*smoothstep(down,.69,1.13)
  const apply=(swing,flex,twist)=>{
   setArm(side,s,swing,forward,flex,plane,up,wave,rest,twist,clavicles)
   wristPose?.()
  }
  // Leave room for the rotating inside seam when the elbow tucks in.
  down=Math.min(down,1.36-(.19*smoothstep(-turn,.17,.75)+.095*smoothstep(turn,.58,1.23))*(1-smoothstep(forward,.22,.55)))
  // The rotating sleeve meets the chest sooner during forward elevation.
  const tucked=smoothstep(turn,.55,1.37)*smoothstep(forward,-.10,.62)
  down=Math.min(down,1.36-.39*tucked)
  apply(down,bend,turn)
  project(side,down,bend,turn,apply,clearanceMargin)
 }

 // Retarget an authored pose without rebuilding it from camera angles.
 // Corrections are relative to the sampled clavicle and elbow orientations.
 const swing=new T.Quaternion(),flexion=new T.Quaternion(),clavicle=new T.Quaternion()
 const change=new T.Quaternion(),rotation=new T.Euler()
 fit.fromClip=(side,s,margin)=>{
  const upper=bone(side+'UpperArm'),fore=bone(side+'LowerArm')
  clavicle.copy(bone(side+'Shoulder').quaternion)
  swing.multiplyQuaternions(clavicle,upper.quaternion)
  flexion.copy(fore.quaternion)
  rotation.setFromQuaternion(swing,'ZYX')
  const down=-s*rotation.z-.075,forward=-s*rotation.y
  const bend=2*Math.atan2(Math.abs(flexion.y),Math.abs(flexion.w))
  const record=pair[s===1?0:1]
  record.aim=null
  record.high=smoothstep(-down,-.12,.26)
  let actual=down
  const adjust=(angle,flex)=>{
   actual=angle
   change.setFromEuler(rotation.set(0,0,-s*(angle-down)))
   upper.quaternion.copy(clavicle).invert().multiply(change).multiply(swing)
   fore.quaternion.copy(flexion)
   fore.rotateY(s*(bend-flex))
  }
  if(margin&&down>1.25)adjust(1.25,bend)
  project(side,actual,bend,0,adjust,margin)
  return axillaWeight(actual,forward)
 }
 function project(side,down,bend,turn,apply,clearanceMargin){
  bone(side+'UpperLeg').getWorldPosition(elbow)
  bone(side+'LowerLeg').getWorldPosition(wrist)
  for(const {centre,t} of thigh)centre.lerpVectors(elbow,wrist,t)
  for(const {joint,centre} of sections)joint.getWorldPosition(centre)
  // Allow the forearm to cross in front when there is room. On the
  // inside of a lean open the shoulder only as far as needed to clear.
  for(let pass=0;pass<4;pass++){
   bone(side+'LowerArm').getWorldPosition(elbow)
   bone(side+'Hand').getWorldPosition(wrist)
   arm.subVectors(wrist,elbow)
   bone(side+'MiddleDistal').getWorldPosition(palm).sub(wrist)
   let correction=0
   for(const {centre,r} of envelope){
    correction=Math.max(correction,clearance(elbow,arm,centre,r+clearanceMargin,.24,1),
                        clearance(wrist,palm,centre,r+clearanceMargin,.48,1.18))
   }
   if(correction<.001)break
   const step=Math.min(correction,.14)
   down=Math.max(-1.3,down-step)
   if(turn<0)turn=Math.min(0,turn+step)
   apply(down,bend,turn)
  }
  if(bend<.55 || down>profile.highSwing)return
  const head=bone('head')
  head.updateWorldMatrix(true,false)
  for(const h of hood)h.centre.copy(h.point).applyMatrix4(head.matrixWorld)
  // Stop flexion before the glove passes through the hood. Reapply
  // tracked wrist orientation after each adjustment to the elbow.
  for(let pass=0;pass<10;pass++){
   bone(side+'Hand').getWorldPosition(wrist)
   bone(side+'LowerArm').getWorldPosition(elbow)
   let gap=Math.min(reachLimit(wrist,carpus),reachLimit(mid.lerpVectors(elbow,wrist,.63),sleeve))
   for(const digit of tips){
    bone(side+digit+'Distal').getWorldPosition(fingers)
    gap=Math.min(gap,reachLimit(fingers,tip),reachLimit(mid.lerpVectors(wrist,fingers,.53),glove))
   }
   if(gap>=0)break
   const angle=bone(side+'LowerArm').rotation.y
   bend=Math.max(.25,Math.min(bend,Math.abs(angle))-Math.min(.30,.004-gap/.29))
   apply(down,bend,turn)
  }
 }

 // Above the head, two gloves can meet beyond the skull envelope. In
 // the chest frame, ease the elbows open only while the hands approach
 // the same height and depth. A single raised arm may cross the centre.
 const localHands=pair.map(()=>tips.map(()=>new T.Vector3()))
 const inverse=new T.Matrix4()
 fit.separate=()=>{
  const active=Math.min(pair[0].high,pair[1].high)
  if(!active)return
  const chest=bone('upperChest')
  chest.updateWorldMatrix(true,false)
  inverse.copy(chest.matrixWorld).invert()
  for(let pass=0;pass<7;pass++){
   for(let i=0;i<2;i++){
    const side=i?'right':'left'
    for(let k=0;k<tips.length;k++){
     const p=localHands[i][k]
     bone(side+tips[k]+'Distal').getWorldPosition(p).applyMatrix4(inverse)
    }
   }
   let press=0
   for(const a of localHands[0])for(const b of localHands[1]){
    const overlap=1-smoothstep(Math.hypot(a.y-b.y,a.z-b.z),.045,.125)
    press=Math.max(press,overlap*(profile.separation+b.x-a.x))
   }
   if(press<.0005)break
   for(let i=0;i<2;i++){
    const arm=bone((i?'right':'left')+'LowerArm')
    const angle=arm.rotation.y
    arm.rotation.y=Math.sign(angle)*Math.max(0,Math.abs(angle)-active*Math.min(.21,press/.62))
    pair[i].aim?.()
   }
  }
 }
 return fit
}
