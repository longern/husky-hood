import * as T from 'three'

const {smoothstep,clamp}=T.MathUtils
const roll=new T.Quaternion(),axis=new T.Vector3(1,0,0)

// Shared by the gallery, idle motion and the pose regression test.
export const relaxedArm={swing:1.303,lift:-.093,flex:.245}

// The two local garment shapes are driven before skinning. As the
// sleeve presses closer than the resting pose, flatten the fold again.
// Keep the ramps in sync with the Blender drivers in trunk.py.
export function axillaWeight(down,forward){
 return smoothstep(down,1.04,1.295)*(1-.94*smoothstep(down,1.30,1.36))
        *(1-.76*smoothstep(forward,-.093,.115))*(1-smoothstep(forward,.28,.7))
}

// Retarget measured directions to the S17b bind vectors (in mm). The
// elbow is 25 mm above and 31 mm in front of the shoulder in the T pose.
// The wrist sits 15 mm behind it. Ignoring these offsets biases every
// reach and subtracts about 11 degrees from the visible elbow bend.
export function trackedArm({swing,lift,turn,flex,up}){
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
export function poseArm(bone,side,sign,down,forward,angle,plane,up,wave,rest=0,measuredTurn=0){
 const upper=bone(side+'UpperArm'),fore=bone(side+'LowerArm'),hand=bone(side+'Hand')
 const bend=angle<2.04?angle:2.04+.18*Math.tanh((angle-2.04)/.18)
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
 shoulder.rotation.set(0,-sign*reach,sign*(lift-settle-.075),'ZYX')
 upper.rotation.set(-turn,-sign*forward,-sign*tilt,'ZYX')
 upper.quaternion.premultiply(roll.copy(shoulder.quaternion).invert())
 // A small carrying angle keeps the relaxed forearm clear of the hip.
 // Fade this out whenever a tracked arm or a gesture takes over.
 fore.rotation.set(0,-sign*bend,sign*.2*rest,'ZYX')
 hand.rotation.set(-(1.18+up*.11),sign*.154*(1-up),sign*(wave-.055))
 hand.quaternion.premultiply(roll.setFromAxisAngle(axis,turn))
}


// Test a swept forearm and palm against the moving chest, waist, hip and thigh
// sections. Radii include the thickness of the S17b sleeve, in metres.
// The solver is stateless: no accumulated offsets when tracking resumes.
export function createArmDriver(bone,setArm){
 const sections=[['upperChest',.218],['chest',.196],['spine',.194],['hips',.229]]
  .map(([name,r])=>({joint:bone(name),r,centre:new T.Vector3()}))
 const thigh=[.18,.38,.61,.82].map(t=>({t,centre:new T.Vector3(),r:.179}))
 const envelope=sections.concat(thigh)
 const elbow=new T.Vector3(),arm=new T.Vector3(),offset=new T.Vector3()
 const wrist=new T.Vector3(),palm=new T.Vector3()
 function clearance(start,dir,centre,r,base,max){
  offset.subVectors(centre,start)
  const t=clamp(offset.dot(dir)/dir.lengthSq(),0,max)
  return (r-offset.addScaledVector(dir,-t).length())/(base+t*dir.length())
 }
 return (side,s,down,forward,bend,plane,up,wave,rest,turn,wristPose)=>{
  const apply=()=>{
   setArm(side,s,down,forward,bend,plane,up,wave,rest,turn)
   wristPose?.()
  }
  // Leave room for the rotating inside seam when the elbow tucks in.
  down=Math.min(down,1.36-(.19*smoothstep(-turn,.17,.75)+.095*smoothstep(turn,.58,1.23))*(1-smoothstep(forward,.22,.55)))
  apply()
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
    correction=Math.max(correction,clearance(elbow,arm,centre,r,.24,1),
                        clearance(wrist,palm,centre,r,.48,1.18))
   }
   if(correction<.001)break
   const step=Math.min(correction,.14)
   down=Math.max(-1.3,down-step)
   if(turn<0)turn=Math.min(0,turn+step)
   apply()
  }
 }
}
