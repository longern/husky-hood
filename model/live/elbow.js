import * as T from 'three'

const roll=new T.Quaternion(),axis=new T.Vector3(1,0,0)

// The HM08 flexor surface faces +Z. Rotate the humerus into the measured
// plane, flex around its local Y hinge, then unwind that roll at the palm.
// Blend out axial rotation when near straight, where the plane is noisy.
export function poseArm(bone,side,sign,down,forward,angle,plane,up,wave){
 const upper=bone(side+'UpperArm'),fore=bone(side+'LowerArm'),hand=bone(side+'Hand')
 const bend=angle<2.04?angle:2.04+.18*Math.tanh((angle-2.04)/.18)
 const turn=1.415*plane*T.MathUtils.smoothstep(bend,.1,.68)
 upper.rotation.set(-turn,-sign*forward,-sign*down,'ZYX')
 fore.rotation.set(0,-sign*bend,0)
 hand.rotation.set(-(1.18+up*.11),sign*.154*(1-up),sign*(wave-.055))
 hand.quaternion.premultiply(roll.setFromAxisAngle(axis,turn))
}
