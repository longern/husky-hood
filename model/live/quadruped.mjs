import {Quaternion,Euler,Vector3,MathUtils} from 'three'
import {footSupport} from './flex.mjs'

// S18 in normalized humanoid space, radians. Crouch, roll onto the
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
// The rounded toe extends beyond the outsole once the heel comes up (mm).
const toeCap=[[-3.12,-72.67,195.63],[-3.07,-58.78,198.88],[-3.06,-54.77,199.30],
 [-3.06,-48.93,199.37],[-3.11,-41.53,198.70]]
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

export function createTabletop(rig){
 const {bone,setArm}=rig
 const hips=bone('hips'),v=new Vector3(),q=new Quaternion(),target=new Quaternion(),e=new Euler()
 const rest=hips.position.clone(),prior=new Vector3(),pose=[]
 const support=rig.tigerSole?footSupport(true,[],rig.tigerSole):footSupport(true,toeCap)
 const feet=sides.map(([side])=>bone(side+'Foot'))
 const joints=Object.values(rig.vrm.humanoid.normalizedHumanBones).map(({node})=>[node,new Quaternion()])
 return (t,head)=>{
  const blend=smoothstep(t,0,transferEnd)
  if(blend<1){
   prior.copy(hips.position)
   for(const [node,rotation] of joints)rotation.copy(node.quaternion)
  }
  for(const [node] of joints)node.quaternion.identity()
  sample(t,pose)
  const [,thigh,knee,,pelvis,angle,down,reach,bend,plant]=pose
  // Transfer weight from the much longer tiger boot onto the front
  // pads. Roll the toes further and let the shoulder stay higher to
  // account for the thicker fur and carpal pad.
  const padded=rig.tigerSole?smoothstep(t,.67,1):0
  const foot=Math.max(0,pose[3])+.337*padded
  const chest=angle-.132*padded
  hips.position.copy(rest)
  hips.rotation.x=pelvis
  const arch=smoothstep(t,.48,1)
  bone('spine').rotation.x=(chest-pelvis)*.48-.02*arch
  bone('chest').rotation.x=(chest-pelvis)*.32+.095*arch
  bone('upperChest').rotation.x=(chest-pelvis)*.20-.075*arch
  // Share extension along the neck. Leave head and facial capture live.
  const nod=chest-1.14*Math.tanh(chest/1.14)+head.pitch*.52
  bone('neck').rotation.set(-.45*chest,head.yaw*.23,head.roll*.18,'YXZ')
  bone('head').rotation.set(nod-.55*chest-.24*arch,head.yaw*.55,head.roll*.46,'YXZ')
  for(const [side,s] of sides){
   bone(side+'UpperLeg').rotation.set(-thigh-pelvis,0,s*.052*smoothstep(t,0,.6),'XZY')
   bone(side+'LowerLeg').rotation.x=knee
   bone(side+'Foot').rotation.x=foot-knee+thigh
   setArm(side,s,down,reach,bend,0,0,0,1-smoothstep(t,0,.35),0)
   const wrist=bone(side+'Hand')
   // Keep the heel under the elbow. Let the digits, not a pitched
   // palm, take up the remaining height of their pads.
   target.setFromEuler(e.set(0,-s*1.49,-s*(.063+.08*padded),'YXZ'))
   target.premultiply(wrist.parent.getWorldQuaternion(q).invert())
   wrist.quaternion.slerp(target,plant)
   for(const [digit,fan,flex] of fingers){
    bone(side+digit+'Proximal').rotation.set(0,-s*fan,-s*(flex+.046*padded))
   }
   bone(side+'ThumbMetacarpal').rotation.set(0,-s*.19,s*.005)
  }
  // Roll around the front of the boot, then solve height AFTER blending
  // with the incoming pose so the soles stay clear through the squat.
  feet[0].getWorldPosition(v)
  hips.position.z+=.183+.075*Math.sin(foot)-.194*Math.cos(foot)-v.z
  if(blend<1){
   hips.position.lerp(prior,1-blend)
   for(const [node,rotation] of joints)node.quaternion.slerp(rotation,1-blend)
  }
  hips.position.y+=lerp(.002,.0008,plant)-Math.min(support(feet[0],0),support(feet[1],1))
 }
}
