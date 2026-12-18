import * as T from 'three'

const {smoothstep}=T.MathUtils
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

// The HM08 flexor surface faces +Z. Rotate the humerus into the measured
// plane, flex around its local Y hinge, then unwind that roll at the palm.
// Blend out axial rotation when near straight, where the plane is noisy.
export function poseArm(bone,side,sign,down,forward,angle,plane,up,wave,rest=0){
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
             *plane*smoothstep(bend,.1,.68)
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
