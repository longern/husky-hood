import * as T from 'three'

const {smoothstep}=T.MathUtils
const roll=new T.Quaternion(),axis=new T.Vector3(1,0,0)

// The HM08 flexor surface faces +Z. Rotate the humerus into the measured
// plane, flex around its local Y hinge, then unwind that roll at the palm.
// Blend out axial rotation when near straight, where the plane is noisy.
export function poseArm(bone,side,sign,down,forward,angle,plane,up,wave){
 const upper=bone(side+'UpperArm'),fore=bone(side+'LowerArm'),hand=bone(side+'Hand')
 const bend=angle<2.04?angle:2.04+.18*Math.tanh((angle-2.04)/.18)
 // Share the swing with the clavicle as the arm rises or reaches
 // forward. Remove its rotation from the local humerus to preserve aim.
 const shoulder=bone(side+'Shoulder')
 const tilt=down+.075
 const elevation=Math.acos(Math.sin(tilt)*Math.cos(forward))
 const lift=.55*smoothstep(elevation,.5,2.8)
 const reach=.32*forward
 shoulder.rotation.set(0,-sign*reach,sign*(lift-.075),'ZYX')
 // A bent wrist above the elbow needs less humeral roll near the
 // torso, especially when the upper arm already points forward.
 const limit=1.415-.75*smoothstep(tilt,.7,1.4)-.72*smoothstep(-tilt,.10,1.05)
 const turn=(limit-.53*smoothstep(forward,.38,1.15)*smoothstep(tilt,.05,1.1))
             *plane*smoothstep(bend,.1,.68)
 upper.rotation.set(-turn,-sign*forward,-sign*tilt,'ZYX')
 upper.quaternion.premultiply(roll.copy(shoulder.quaternion).invert())
 fore.rotation.set(0,-sign*bend,0)
 hand.rotation.set(-(1.18+up*.11),sign*.154*(1-up),sign*(wave-.055))
 hand.quaternion.premultiply(roll.setFromAxisAngle(axis,turn))
}
