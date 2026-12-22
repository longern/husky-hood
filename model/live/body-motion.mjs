import {Euler,MathUtils,Quaternion,Vector3} from 'three'

const {clamp,smoothstep}=MathUtils

// Run on *new camera samples* only. A short outlier must not be accepted
// repeatedly just because rendering is faster than inference.
function channel(noise,travel,angle=false){
 let value,last,attack=0
 return (target,dt,confidence)=>{
  if(!Number.isFinite(target))return value??0
  if(value===undefined||dt>1.2){value=last=target;attack=0}
  if(angle)target=value+wrap(target-value)
  const innovation=target-value
  // Only accept a large depth change at full speed after confirmation.
  const confirmed=Math.sign(last-value)===Math.sign(innovation)&&Math.abs(last-value)>.5*travel
  const spike=Math.abs(innovation)>1.65*travel&&!confirmed
  const limit=spike ? .35*travel : Math.abs(last-value)+travel
  last=target
  const delta=clamp(innovation,-limit,limit)
  // Sustain the fast response briefly to complete a confirmed turn.
  attack=Math.max(attack*Math.exp(-dt/.45),smoothstep(Math.abs(delta),noise,travel))
  const motion=attack
  const speed=(.22+.78*confidence)/(.24-.202*motion)
  const step=Math.sign(delta)*Math.max(0,Math.abs(delta)-noise*(1-motion))
  value+=step*(1-Math.exp(-dt*speed))
  return value
 }
}

export const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v))

// A small, bounded set of channels shared by the render worker and
// calibration. Missing hips must not drive a synthetic pelvis tilt.
const segments=[
 {name:'tilt',count:2,limit:.32},
 {name:'spine',count:3,limit:.26},
 {name:'chest',count:3,limit:.26},
 {name:'shoulders',count:4,limit:.42}
]
export function createBodyDriver(){
 const yaw=channel(.013,.10,true),lean=channel(.008,.065),pitch=channel(.015,.085)
 const twist=channel(.018,.115)
 const filters=segments.map(({name,count})=>
  [name,Array.from({length:count},()=>channel(.009,.08))])
 const limbs=[0,1].map(()=>({hip:channel(.018,.17),knee:channel(.02,.18),
  open:channel(.012,.12),foot:channel(.018,.14)}))
 let at=-Infinity,hipAt=-Infinity,legsAt=-Infinity,legs=null
 return (b,time,basePitch=0,base)=>{
  const dt=Math.max(.001,(time-at)/1000)
  at=time
  const confidence=smoothstep(b.confidence,.48,.93)
  if(b.hip)hipAt=time
  // Don't subtract a calibrated forward bend from an invented zero
  // when the pelvis falls below the frame. Coast, then relax to baseline.
  const coast=time-hipAt<550
  const target=b.hip?b.pitch:coast?undefined:basePitch
  const hipConfidence=b.hip?smoothstep(b.pelvis,.48,.90):.13
  const offset=Number.isFinite(b.pelvisYaw)?wrap(b.pelvisYaw-b.yaw)
   :coast?undefined:base?.waist??0
  const waist=twist(offset,dt,Math.min(hipConfidence,confidence))
  const joints={}
  for(const [key,axes] of filters){
   const shoulder=key==='shoulders'
   joints[key]=axes.map((filter,i)=>{
    const value=shoulder||b.hip?b[key]?.[i]??0
     :coast?undefined:base?.[key]?.[i]??0
    return filter(value,dt,shoulder?confidence:hipConfidence)
   })
  }
  if(b.legs.every(Boolean)){
   const interval=(time-legsAt)/1000
   legs=b.legs.map((leg,i)=>Object.fromEntries(Object.entries(limbs[i]).map(
    ([k,filter])=>[k,filter(leg[k],interval,confidence)])))
   legsAt=time
  }else if(time-legsAt>330)legs=null
  return {...b,...joints,waist,legs,yaw:yaw(b.yaw,dt,confidence),lean:lean(b.lean,dt,confidence),
   pitch:pitch(target,dt,hipConfidence)}
 }
}

export function torsoBaseline(b){
 if(!b)return
 const {waist,tilt,spine,chest,shoulders}=b
 return {waist,tilt,spine,chest,shoulders}
}

// Apply the same neutral pose, response time and dropout ease to the
// rotation of the trunk and the small deviations along its chain.
export function torsoPose(b,base,mix,ease){
 const target=(v,ref,limit)=>b?clamp(v-(ref??0),-limit,limit):0
 const waist=mix('waist',target(b?.waist,base?.waist,1.05),ease)
 const pose={waist}
 for(const {name,count,limit} of segments){
  const values=pose[name]=[]
  for(let i=0;i<count;i++){
   values.push(mix(name+i,target(b?.[name][i],base?.[name][i],limit),ease))
  }
 }
 return pose
}

// Fit a pinhole camera translation to the paired 2D and metric landmarks.
// The network already expresses the 3D points in camera axes. Fix the
// scale from the rig's shoulder span and solve only the three translations.
// FOV is measured along the longer edge of the sensor image.
export function estimateCamera({anchors,aspect},span,lens){
 const l=anchors.find(p=>p.id===11),r=anchors.find(p=>p.id===12)
 if(!l||!r||Math.min(l.score,r.score)<.68||!(aspect>0))return null
 const width=Math.hypot(l.x-r.x,l.y-r.y,l.z-r.z)
 if(width<.18||width>.68||Math.hypot((l.u-r.u)*aspect,l.v-r.v)<.055)return null
 const scale=span/width,half=Math.tan(lens*Math.PI/360)/Math.max(1,aspect)
 const points=anchors.map(p=>{
  const shoulder=p===l||p===r
  const priority=shoulder?1:(p.id===23||p.id===24) ? .42 : .12
  const u=(2*p.u-1)*half*aspect,v=(2*p.v-1)*half
  const x=scale*(p.x-(l.x+r.x)/2),y=scale*(p.y-(l.y+r.y)/2)
  const z=scale*(p.z-(l.z+r.z)/2)
  return {u,v,z,a:x-u*z,b:y-v*z,weight:priority*p.score**2,shoulder}
 })
 // u*D - Tx = X - u*Z, likewise for v. Eliminate Tx,Ty by centring.
 // Seed with shoulders, then down-weight elbows and knees that do not
 // reproject well. A single swinging limb should not zoom the camera.
 let tx,ty,d
 for(let iteration=0;iteration<3;iteration++){
  let sum=0,su=0,sv=0,sa=0,sb=0,uv=0,ab=0
  for(const p of points){
   if(!iteration&&!p.shoulder)continue
   const {u,v,a,b}=p
   const error=iteration?Math.hypot(u*d-tx-a,v*d-ty-b):0
   const w=p.weight/(1+(error/.048)**2)
   sum+=w;su+=w*u;sv+=w*v;sa+=w*a;sb+=w*b
   uv+=w*(u*u+v*v);ab+=w*(u*a+v*b)
  }
  const den=uv-(su*su+sv*sv)/sum
  if(!(den>1e-6))return null
  d=(ab-(su*sa+sv*sb)/sum)/den
  if(!(d>.36&&d<10))return null
  tx=(su*d-sa)/sum;ty=(sv*d-sb)/sum
 }
 if(!Number.isFinite(tx+ty+d))return null
 return {x:tx,y:ty,depth:d,half,aspect}
}

export function createCameraMatch(camera,controls,shoulders){
 const a=new Vector3(),b=new Vector3(),offset=new Vector3()
 const orientation=new Quaternion(),euler=new Euler()
 shoulders(a,b)
 const span=a.distanceTo(b)
 const initialFov=camera.fov
 let fit,at,filters,previous
 function clear(){
  fit=previous=undefined
  controls.enabled=true
  camera.fov=initialFov
  camera.updateProjectionMatrix()
 }
 function sample(body,stamp,lens,reset=false){
  const p=estimateCamera(body,span,lens)
  if(!p)return false
  if(reset||!fit||fit.aspect!==p.aspect||fit.half!==p.half){
   filters=[channel(.004,.045),channel(.004,.045),channel(.018,.105)]
   at=-Infinity
   previous=undefined
  }
  const dt=Math.max(.001,(stamp-at)/1000)
  at=stamp
  // Smooth image position separately from log distance. Motion towards
  // the lens must not cause sideways drift when standing off centre.
  const raw=[p.x/p.depth,p.y/p.depth,Math.log(p.depth)]
  const [u,v,d]=filters.map((f,i)=>f(raw[i],dt,body.confidence))
  fit={...p,u,v,d}
  return true
 }
 function draw(dt,base){
  if(!fit)return false
  controls.enabled=false
  const fov=Math.atan(fit.half*Math.max(1,fit.aspect/camera.aspect))*360/Math.PI
  if(Math.abs(camera.fov-fov)>.001){
   camera.fov=fov
   camera.updateProjectionMatrix()
  }
  // Estimate orientation once at neutral calibration. Re-estimating
  // from the current shoulder line would cancel the user's turns.
  // Without a pelvis there is no measured vertical axis. At calibration
  // assume a level gaze into the lens and use the eye ray for elevation.
  const ray=Math.atan((1-2*(base.eyeY??.5))*fit.half)
  const elevation=base.levelGaze?clamp(ray,-.46,.46):base.sp??0
  orientation.setFromEuler(euler.set(elevation,base.sy??0,base.sl??0,'YXZ')).invert()
  previous??={...fit}
  const alpha=1-Math.exp(-dt/.105)
  for(const k of ['u','v','d'])previous[k]+=alpha*(fit[k]-previous[k])
  shoulders(a,b)
  const centre=a.lerp(b,.5)
  // The preview is mirrored horizontally and image Y points down.
  offset.set(previous.u,previous.v,1).multiplyScalar(Math.exp(previous.d))
  camera.quaternion.copy(orientation)
  camera.position.copy(centre).add(offset.applyQuaternion(orientation))
  return true
 }
 return {sample,draw,clear}
}
