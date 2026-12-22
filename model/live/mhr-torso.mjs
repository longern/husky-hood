import {Euler} from 'three/src/math/Euler.js'
import {Quaternion} from 'three/src/math/Quaternion.js'

// Sparse rotation rows and rest frames of the pinned mhr-body.onnx
// (eca2224d…, MHR 127 joints). Translations and bone scales do not
// affect rotation. Normalized VRM bones use the axes of the bind pose.
const bind=new Quaternion(.489931,.509870,.489931,.509870).normalize()
const right=new Quaternion(.668273,.174168,.226771,-.686769).normalize()
const left=new Quaternion(.686769,.226771,-.174168,.668273).normalize()
function joint(x,y,z,rest){
 const q=new Quaternion().setFromEuler(new Euler(x,y,z,'ZYX'))
 if(rest)q.premultiply(rest).multiply(rest.clone().invert())
 // Mirror the performer across X and exchange left/right for the selfie.
 q.y=-q.y
 q.z=-q.z
 return q
}

export function mhrChain(p){
 if(p?.length!==204||!p.every(Number.isFinite))throw Error('Invalid InstantHMR parameters')
 const hips=joint(p[3],p[4],p[5])
 const low=joint(p[6]+.01*p[7],p[8]+.22*p[9],p[10]+.16*p[11],bind)
 const mid=joint(p[12]+.12*p[7]+.07*p[13],p[14]+.14*p[9]+.08*p[15],p[16]+.42*p[11]+.22*p[17],bind)
 const high=joint(p[18]+.22*p[7]+.42*p[13],p[19]+.11*p[9]+.23*p[15],p[20]+.06*p[11]+.13*p[17],bind)
 const top=joint(p[21]+.16*p[13],p[22]+.22*p[15],p[23]+.01*p[17],bind)
 const lumbar=hips.clone().multiply(low)
 const spine=lumbar.clone().multiply(mid)
 const chest=spine.clone().multiply(high)
 const upper=chest.clone().multiply(top)
 const leftShoulder=joint(p[30],p[31],p[32],right)
 const rightShoulder=joint(p[40],p[41],p[42],left)
 return {hips,lumbar,spine,chest,upper,leftShoulder,rightShoulder}
}

const angles=q=>new Euler().setFromQuaternion(q,'YXZ')
export function mhrTorso(parameters){
 const {hips,spine,chest,upper,leftShoulder,rightShoulder}=mhrChain(parameters)
 const root=angles(hips),top=angles(upper)
 const l=angles(leftShoulder),r=angles(rightShoulder)
 // Transmit the curvature relative to a uniform bend. The last VRM
 // segment will absorb the residual after filtering and calibration.
 function curve(q,t){
  const e=angles(hips.clone().slerp(upper,t).invert().multiply(q))
  return [e.x,e.y,e.z]
 }
 return {yaw:top.y,lean:top.z,pitch:top.x,pelvisYaw:root.y,
  tilt:[root.x,root.z],spine:curve(spine,.32),chest:curve(chest,.70),
  shoulders:[l.z,-l.y,-r.z,r.y]}
}
