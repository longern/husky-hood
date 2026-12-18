// Radians in normalized humanoid space. Only the S17b 1.0 garment has
// these baked fields. All pose weights are recomputed, even on a reset.
import { Euler, Quaternion, Vector3, MathUtils } from 'three'
const {clamp,smoothstep}=MathUtils
const sides=[['left',1],['right',-1]]
const xAxis=new Vector3(1,0,0)

export function flexDriver(suit,bone){
 const index=suit?.morphTargetDictionary
 if(index?.ThighContact===undefined)return ()=>{}
 const put=(key,w)=>{suit.morphTargetInfluences[index[key]]=clamp(w,0,1)}
 const rot=new Quaternion(),axis=new Vector3(),e=new Euler()
 function pair(fwd,back,v){
  put(fwd,Math.max(0,v))
  put(back,Math.max(0,-v))
 }
 return ()=>{
  let close=0
  for(const [side,s] of sides){
   const q=name=>bone(side+name).quaternion
   rot.copy(q('Shoulder')).multiply(q('UpperArm'))
   axis.copy(xAxis).applyQuaternion(rot)
   const down=Math.atan2(-s*axis.y,axis.x)-.075
   const reach=Math.asin(clamp(s*axis.z,-1,1))
   const roll=Math.abs(e.setFromQuaternion(rot,'ZYX').x)
   // At the relaxed pose the two surfaces are almost tangent. Release
   // the fine correction before larger adduction, reach or internal roll.
   const contact=smoothstep(down,1.24,1.303)*(1-smoothstep(down,1.303,1.310))
   put(side+'ArmContact',contact*(1-smoothstep(Math.abs(reach+.093),0,.055))*(1-smoothstep(roll,0,.14)))
   put(side+'ArmRaise',smoothstep(s*e.setFromQuaternion(q('UpperArm'),'ZYX').z,.04,1.065))
   const bend=-s*e.setFromQuaternion(q('LowerArm'),'YZX').y
   put(side+'ElbowFlex',smoothstep(bend,.08,2.042))
   pair(side+'WristFlex',side+'WristExtend',-s*e.setFromQuaternion(q('Hand'),'ZYX').z/.628)
   if(index[side+'IndexCurl']!==undefined){
    for(const digit of ['Index','Middle','Ring','Little']){
     const hinge=q(digit+'Intermediate')
     put(side+digit+'Curl',-s*2*Math.atan2(hinge.z,hinge.w)/1.53)
    }
    // VRM 1.0 calls the first thumb bone Metacarpal.
    const thumb=q('ThumbMetacarpal')
    put(side+'ThumbCurl',-s*e.setFromQuaternion(thumb,'XYZ').z/1.08)
   }
   const thigh=e.setFromQuaternion(q('UpperLeg'),'ZXY')
   const open=s*thigh.z,hip=-thigh.x
   close-=open
   put(side+'HipFlex',smoothstep(hip,0,1.309))
   put(side+'HipOpen',smoothstep(open,0,.471))
   // ZXY folds flexion past 90 degrees back into the first quadrant.
   // Read the local hinge twist directly for the full knee range.
   const shin=q('LowerLeg')
   const knee=2*Math.atan2(shin.x*Math.sign(shin.w),Math.abs(shin.w))
   put(side+'KneeFlex',smoothstep(knee,0,1.937))
   if(index[side+'KneePress']!==undefined)put(side+'KneePress',smoothstep(knee,.24,1.43)*(1-smoothstep(knee,1.71,2.076)))
   const ankle=e.setFromQuaternion(q('Foot'),'XZY').x
   pair(side+'AnkleFlex',side+'AnkleExtend',-ankle/(ankle<0 ? .419 : .559))
  }
  put('ThighContact',close/.14)
  let pitch=0,lean=0
  for(const name of ['spine','chest','upperChest']){
   e.setFromQuaternion(bone(name).quaternion,'YXZ')
   pitch+=e.x
   lean+=e.z
  }
  pair('WaistForward','WaistBack',pitch/.39)
  pair('WaistLeft','WaistRight',lean/.4)
  pair('NeckForward','NeckBack',e.setFromQuaternion(bone('neck').quaternion,'YXZ').x/.27)
 }
}

// Keep the soles at floor level as the knees bend. Use the same normalized
// skeleton as the pose driver so that tracking does not drift between frames.
export function legDriver(bone){
 const root=bone('hips')
 const feet=sides.map(([side])=>bone(side+'Foot'))
 const restZ=root.position.z
 const ankles=feet.map(foot=>foot.getWorldPosition(new Vector3()))
 const centreZ=(ankles[0].z+ankles[1].z)*.5
 const localUp=new Vector3(),p=new Vector3(),q=new Quaternion()
 function height(foot){
  foot.getWorldPosition(p)
  foot.getWorldQuaternion(q)
  // Heel and front edge in metres from the boot's pivot.
  const x=localUp.set(0,1,0).applyQuaternion(q.invert())
  return p.y-.077*x.y+Math.min(-.065*x.z,.164*x.z)-.052*Math.abs(x.x)
 }
 const floor=Math.min(...feet.map(height))
 return (legs)=>{
  // Only close the thighs together as a pair. A wider stance still permits
  // independent outward movement. Avoid driving a thigh through its neighbour.
  const raised=Math.max(Math.abs(legs[0].hip),Math.abs(legs[1].hip))
  const safeClose=.07-.036*smoothstep(raised,0,.074)
  const together=clamp(Math.max(legs[0].open,legs[1].open),-safeClose,0)
  for(const [i,[side,s]] of sides.entries()){
   const {hip,knee,open,ankle}=legs[i]
   const adduct=together*(1-smoothstep(raised,.05,.48))
   const angle=Math.max(0,open)+adduct
   bone(side+'UpperLeg').rotation.set(-hip,0,s*angle,'ZXY')
   bone(side+'LowerLeg').rotation.x=knee
   bone(side+'Foot').rotation.set(ankle,0,-s*angle,'XZY')
  }
  // During a two-foot squat the pelvis travels back as it lowers. Cancel
  // common ankle travel from FK, not the individual motion of a step.
  // Recompute from the bind pose, including after a camera dropout.
  root.position.z=restZ
  const [left,right]=feet.map((foot,i)=>foot.getWorldPosition(ankles[i]))
  const planted=1-smoothstep(Math.abs(left.y-right.y),.018,.075)
  const paired=1-smoothstep(Math.abs(left.z-right.z),.055,.17)
  const bend=smoothstep(Math.min(legs[0].knee,legs[1].knee),0,.016)
  root.position.z+=(centreZ-(left.z+right.z)*.5)*planted*paired*bend
  root.position.y+=floor-Math.min(...feet.map(height))
 }
}
