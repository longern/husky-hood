// Radians in normalized humanoid space. Only the S18 1.0 garment has
// these baked fields. All pose weights are recomputed, even on a reset.
import { Euler, Quaternion, Vector3, MathUtils } from 'three'
import { axillaCompression } from './elbow.js'
import sole from './sole.json' with {type:'json'}
const {clamp,smoothstep}=MathUtils
const fullPress=1-axillaCompression(1.36)
const sides=[['left',1],['right',-1]]
const xAxis=new Vector3(1,0,0)

// Remove axial forearm roll first. Project the remaining swing rotation
// vector onto the local flexion axis. Invariant to q -> -q and to either
// hand turning over. The zero-swing limit is zero, including pure roll.
export function wristBend({x,y,z,w}){
 const twist=Math.hypot(w,x),swing=Math.hypot(y,z)
 if(twist<1e-7||swing<1e-7)return 0
 return 2*Math.atan2(swing,twist)*(w*z-x*y)/(twist*swing)
}

// Estimate support from the palm heel's clearance and orientation. Sideways
// hands, a hand raised off the floor, and free extension carry no load.
function palmPressure(hand,extension,point){
 if(extension<=0)return 0
 hand.updateWorldMatrix(true,false)
 const normalY=point.setFromMatrixColumn(hand.matrixWorld,1).normalize().y
 const height=point.set(0,-.042,0).applyMatrix4(hand.matrixWorld).y
 return (1-smoothstep(height,.001,.010))*smoothstep(normalY,.89,.995)*smoothstep(extension,.75,1.32)
}

// One Gaussian per sampled pose. The centres are also used for the
// offline volume solve. Compute the weights in the chest frame, keeping
// signed axial turn separate from the elevation shared with the clavicle.
function sleeveDriver(suit,index,side,sleeve){
 const centres=Object.values(sleeve.poses)
 const keys=Object.keys(sleeve.poses).map(name=>index[side+'Sleeve'+name])
 if(keys.some(k=>k===undefined))return ()=>{}
 const [sd,sr,st,sb]=sleeve.radius
 const weights=new Float32Array(keys.length)
 return (down,reach,turn,bend)=>{
  // Preserve the near-contact solution at rest. Allow a forward reach
  // to clear the torso even if the arm has little lateral abduction.
  const release=1-smoothstep(down,.98,1.265)*(1-smoothstep(Math.abs(reach),.12,.67))
  let sum=0
  for(let i=0;i<keys.length;i++){
   const c=centres[i]
   const d=((down-c[0])/sd)**2+((reach-c[1])/sr)**2+((turn-c[2])/st)**2+((bend-c[3])/sb)**2
   sum+=weights[i]=Math.exp(-.5*d)
  }
  for(let i=0;i<keys.length;i++)suit.morphTargetInfluences[keys[i]]=sum?release*weights[i]/sum:0
 }
}

export function flexDriver(suit,bone,{sleeve,elbow}={}){
 const index=suit?.morphTargetDictionary
 if(index?.ThighContact===undefined)return ()=>{}
 const elbowSteps=Object.entries(elbow.profiles)
 const sleeves={left:sleeveDriver(suit,index,'left',sleeve),right:sleeveDriver(suit,index,'right',sleeve)}
 const put=(key,w)=>{if(index[key]!==undefined)suit.morphTargetInfluences[index[key]]=clamp(w,0,1)}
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
   const turn=-e.setFromQuaternion(rot,'ZYX').x
   const retained=axillaCompression(down)
   const alignment=(1-smoothstep(Math.abs(reach+.093),0,.055))*(1-smoothstep(Math.abs(turn),0,.14))
   put(side+'ArmContact',smoothstep(down,1.235,1.30)*retained*alignment)
   // Blend in the two-sided pressure solve only past first contact.
   if(index[side+'AxillaPress']!==undefined)
    put(side+'AxillaPress',Math.min(1,(1-retained)/fullPress)*alignment)
   if(index[side+'AxillaFold']!==undefined){
    // A sleeve reaching across the chest starts to crease at less roll.
    const fold=smoothstep(turn+.30*smoothstep(reach,.50,.90),.70,1.19)
    put(side+'AxillaFold',fold*smoothstep(down,.50,.95)*smoothstep(reach,.06,.44))
   }
   put(side+'ArmRaise',smoothstep(s*e.setFromQuaternion(q('UpperArm'),'ZYX').z,.04,1.065))
   const bend=-s*e.setFromQuaternion(q('LowerArm'),'YZX').y
   sleeves[side](down,reach,turn,bend)
   if(index[side+'Elbow125']!==undefined){
    const degrees=MathUtils.radToDeg(bend-elbow.offset)
    for(const [key,[,start,end]] of elbowSteps)put(side+key,smoothstep(degrees,start,end))
    if(index[side+'ElbowPress125']!==undefined){
     const d=Math.min(degrees,elbow.contact.at(-1))
     for(let i=0;i<elbow.contact.length;i++){
      const a=elbow.contact[i]
      const neighbour=d<a?elbow.contact[i-1]??2*a-elbow.contact[1]:elbow.contact[i+1]??elbow.contact[i-1]
      put(side+'ElbowPress'+a,1-Math.abs((d-a)/(neighbour-a)))
     }
    }
   }else put(side+'ElbowFlex',smoothstep(bend,.08,2.042))
   const wrist=-s*wristBend(q('Hand'))
   pair(side+'WristFlex',side+'WristExtend',Math.sign(wrist)*smoothstep(Math.abs(wrist),0,MathUtils.degToRad(82)))
   if(index[side+'PalmPress']!==undefined)
    put(side+'PalmPress',palmPressure(bone(side+'Hand'),-wrist,axis))
   if(index[side+'IndexCurl']!==undefined){
    for(const digit of ['Index','Middle','Ring','Little']){
     const hinge=q(digit+'Intermediate')
     const bend=clamp(-s*2*Math.atan2(hinge.z,hinge.w)/1.53,0,1)
     put(side+digit+'Curl',bend*(.24+.76*bend))
    }
    // VRM 1.0 calls the first thumb bone Metacarpal.
    const thumb=q('ThumbMetacarpal')
    put(side+'ThumbCurl',-s*e.setFromQuaternion(thumb,'XYZ').z/1.08)
   }
   const thigh=e.setFromQuaternion(q('UpperLeg'),'YZX')
   const open=s*thigh.z,hip=-thigh.x
   close-=open
   put(side+'HipFlex',smoothstep(hip,0,1.309))
   put(side+'HipOpen',smoothstep(open,0,.471))
   // Extract the knee hinge without folding angles past 90 degrees.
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

// Project the boot's support points onto world up. The tiger's samples
// include the claws and the rolling toe cap, relative to its own ankle.
export function footSupport(fitted=true,extra=[],samples=sole,bone){
 const points=samples.concat(extra)
 const localUp=new Vector3(),p=new Vector3(),q=new Quaternion()
 const toes=bone&&points.some(p=>p[3]>0)?sides.map(([side])=>bone(side+'Toes')):null
 const delta=new Vector3()
 return (foot,i)=>{
  foot.getWorldPosition(p)
  if(!fitted)return p.y
  foot.getWorldQuaternion(q)
  // Support points relative to the ankle, in mm.
  // Mirror the offset (not the slope) for the other boot.
  const n=localUp.set(0,1,0).applyQuaternion(q.invert())
  // Transform the support plane into toe space once, then blend the
  // two projected heights with the same weights as the skinned shoe.
  const toe=toes?.[i]
  const flex=toe?.parent===foot
  let pivot=0
  if(flex){
   delta.copy(n).applyQuaternion(q.copy(toe.quaternion).invert()).sub(n)
   pivot=1000*delta.dot(toe.position)
  }
  let h=Infinity
  for(const point of points){
   const x=i?-point[0]:point[0],y=point[1],z=point[2]
   let d=n.x*x+n.y*y+n.z*z
   if(flex&&point[3])d+=point[3]*(delta.x*x+delta.y*y+delta.z*z-pivot)
   h=Math.min(h,d)
  }
  return p.y+.001*h
 }
}

// Keep the soles at floor level as the knees bend. Use the same normalized
// skeleton as the pose driver so that tracking does not drift between frames.
export function legDriver(bone, fitted=true,samples){
 const root=bone('hips')
 const feet=sides.map(([side])=>bone(side+'Foot'))
 const restX=root.position.x,restZ=root.position.z
 const ankles=feet.map(foot=>foot.getWorldPosition(new Vector3()))
 const centreZ=(ankles[0].z+ankles[1].z)*.5-restZ
 const height=footSupport(fitted,[],samples,bone),q=new Quaternion()
 const floor=Math.min(...feet.map(height))
 const counter=new Quaternion(),vertical=new Vector3(0,1,0)
 return (legs,yaw=0)=>{
  // Thigh angles were resolved around the pelvis heading. Remove its
  // pitch and roll so an independent pelvic tilt cannot bend both legs.
  counter.copy(root.quaternion).invert().multiply(q.setFromAxisAngle(vertical,yaw))
  // Only close the thighs together as a pair. A wider stance still permits
  // independent outward movement. Avoid driving a thigh through its neighbour.
  const raised=Math.max(Math.abs(legs[0].hip),Math.abs(legs[1].hip))
  const safeClose=.07-.036*smoothstep(raised,0,.074)
  const together=clamp(Math.max(legs[0].open,legs[1].open),-safeClose,0)
  for(const [i,[side,s]] of sides.entries()){
   const {hip,knee,open,ankle}=legs[i]
   const adduct=together*(1-smoothstep(raised,.05,.48))
   const angle=Math.max(0,open)+adduct
   // In a wide squat, rotate the whole bending plane towards the
   // toes. Abduction alone would leave the knees pointing inwards.
   const turnout=Math.min(.54,1.45*Math.max(0,angle))*smoothstep(knee,.13,1.45)*smoothstep(hip,.15,.9)
   bone(side+'UpperLeg').rotation.set(-hip,s*turnout,s*angle,'YZX')
   bone(side+'UpperLeg').quaternion.premultiply(counter)
   bone(side+'LowerLeg').rotation.x=knee
   bone(side+'Foot').rotation.set(ankle,0,-s*angle,'XZY')
  }
  // During a two-foot squat the pelvis travels back as it lowers. Cancel
  // common ankle travel from FK, not the individual motion of a step.
  // Recompute from the bind pose, including after a camera dropout.
  root.position.x=restX
  root.position.z=restZ
  const [left,right]=feet.map((foot,i)=>foot.getWorldPosition(ankles[i]))
  const planted=1-smoothstep(Math.abs(left.y-right.y),.018,.075)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const depth=v=>(v.x-restX)*sin+(v.z-restZ)*cos
  const a=depth(left),b=depth(right)
  const paired=1-smoothstep(Math.abs(a-b),.055,.17)
  const bend=smoothstep(Math.min(legs[0].knee,legs[1].knee),0,.016)
  const shift=(centreZ-(a+b)*.5)*planted*paired*bend
  root.position.x+=shift*sin
  root.position.z+=shift*cos
  root.position.y+=floor-Math.min(...feet.map(height))
 }
}
