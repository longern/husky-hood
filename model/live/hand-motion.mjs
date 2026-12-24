import {Vector3, Quaternion, Matrix4, Euler, MathUtils} from 'three'

const {clamp,lerp,smoothstep}=MathUtils
const vec=()=>new Vector3()
const fingers=['Index','Middle','Ring','Little']
const joints=['Proximal','Intermediate','Distal']
const thumb=['Metacarpal','Proximal','Distal']
const thumbAxis=[new Vector3(1,-.1,.27).normalize(),new Vector3(1,.1,-.27).normalize()]
const sides=['left','right']
// At rest the little finger hangs lower and the terminal joints
// flex less than the middle joints. Use the same pose on tracking loss.
const relaxed=[[.66,.76,.47],[.79,.91,.57],[.96,1,.67],[1.14,1.22,.78]]
const contact=[1.074,1.099,.734]
// Thumb base orientation at pad contact, before mirroring to the other
// hand. Roll the padded mitt further so the fur meets before the claws.
const fittedThumb=[.223,.458,.893]
const mittThumb=[.38,.33,.69]

export function relaxDigits(bone,side,s,rest){
 for(let j=0;j<4;j++)for(let k=0;k<3;k++){
  bone(side+fingers[j]+joints[k])?.rotation.set(0,0,-s*rest*relaxed[j][k],'ZYX')
 }
}

// The distal claws of the padded tiger paw reach the palm well before
// an ungloved fingertip. Share a smooth limit across the flexion chain,
// preserving independent fingers on the original five-finger glove.
export function limitPawFlexion(bone,side,mitt=false){
 for(const finger of fingers){
  const digits=joints.map(joint=>bone(side+finger+joint))
  // In the four-pocket mitt, the tip is skinned equally to the last two
  // phalanges. Count half the final bend when limiting the visible arc.
  const angle=digits.reduce((a,digit,k)=>a+Math.abs(digit.rotation.z)*(mitt&&k===2 ? .5 : 1),0)
  if(angle<=1.86)continue
  const factor=(1.86+.86*Math.tanh((angle-1.86)/.86))/angle
  for(const digit of digits)digit.rotation.z*=factor
 }
 if(!mitt)return
 // Two fingers share one padded pocket. Blend joint rotations before
 // skinning so opposite curls do not flatten the outer pad or its claw.
 for(const joint of joints){
  const ring=bone(side+'Ring'+joint).quaternion
  const little=bone(side+'Little'+joint).quaternion
  ring.slerp(little,.5)
  little.copy(ring)
 }
 // Leave 2° and 3° of clearance either side of the centre pocket.
 // The thumb spreads less in the mitt but can still oppose for a pinch.
 const s=side==='left'?1:-1
 const centre=bone(side+'MiddleProximal').rotation.y
 const index=bone(side+'IndexProximal').rotation
 const ring=bone(side+'RingProximal').rotation
 index.y=centre-s*Math.max(.035,s*(centre-index.y))
 ring.y=centre+s*Math.max(.055,s*(ring.y-centre))
 bone(side+'LittleProximal').rotation.y=ring.y
 const thumb=bone(side+'ThumbMetacarpal').rotation
 const opening=.07+.13*Math.tanh(-s*thumb.y/.25)
 thumb.y=lerp(-s*opening,thumb.y,smoothstep(Math.abs(thumb.z),0,.80))
}

// The video itself is unmirrored. The S17b selfie convention maps Pose
// wrist 16 (the user's right) to the avatar's left. Prefer the corresponding
// body wrist when visible and use handedness and continuity in close-ups.
export function assignHands(items,wrists={},previous={},aspect=1){
 const complete=pts=>pts?.length===21&&pts.every(p=>Number.isFinite(p.x+p.y+p.z))
 const valid=items.filter(h=>complete(h.points)&&complete(h.world)).slice(0,2)
 const dist=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
 function cost(item,side){
  const p=item.points[0],anchor=wrists[side],prev=previous[side]
  const mismatch=(item.label==='Right')!==(side==='left')
  const proximity=anchor ? Math.min(.45,dist(p,anchor)) : .22
  const continuity=prev ? .7*Math.min(.28,dist(p,prev.p)) : .10
  return proximity+continuity+(mismatch ? .18*item.score : 0)
 }
 const [a,b]=valid
 if(!a)return {}
 const swap=cost(a,'right')+(b?cost(b,'left'):0)<cost(a,'left')+(b?cost(b,'right'):0)
 if(!b)return swap?{right:a}:{left:a}
 return swap?{right:a,left:b}:{left:a,right:b}
}

function palm(points,s){
 const dir=vec().add(points[5]).addScaledVector(points[9],2).add(points[13]).add(points[17]).multiplyScalar(.2).sub(points[0])
 const normal=vec().subVectors(points[5],points[17]).cross(dir).multiplyScalar(s)
 if(dir.lengthSq()<1e-8||normal.lengthSq()<1e-12)return null
 dir.normalize();normal.normalize()
 const across=vec().crossVectors(dir,normal).multiplyScalar(s)
 const local=points.map(p=>{
  const d=vec().subVectors(p,points[0])
  return new Vector3(d.dot(dir),d.dot(normal),d.dot(across))
 })
 return {local,rotation:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(dir.multiplyScalar(s),normal,across))}
}

// Recover flexion in a hand-relative frame. 3D landmarks preserve depth
// when the fingers curl toward the camera. Image landmarks help with spread.
export function measureHand(item,s,aspect){
 const convert=(points,scale)=>points.map(p=>new Vector3(-p.x*scale,-p.y,-p.z*scale))
 const image=palm(convert(item.points,aspect),s)
 const metric=palm(convert(item.world,1),s)
 if(!image||!metric)return null
 const link=(p,i)=>vec().subVectors(p[i+1],p[i])
 const bends=(p,i)=>{
  const a=link(p,i),b=link(p,i+1),c=link(p,i+2)
  return [Math.atan2(-a.y,a.x),a.angleTo(b),b.angleTo(c),Math.atan2(a.z,Math.hypot(a.x,a.y))]
 }
 const digits=fingers.map((_,j)=>{
  const i=5+4*j
  const w=bends(metric.local,i),v=bends(image.local,i)
  const pip=lerp(w[1],v[1],.23)
  const curl=smoothstep(pip,.28,1.46)
  const knuckle=clamp(.8*w[0]+.2*v[0],0,1.1)
  // A thick glove closes earlier than bare fingers. Couple distal flexion
  // to the middle joint to damp the noisy tips hidden inside a fist.
  const a=clamp(lerp(knuckle,[1.22,1.37,1.41,1.43][j],.98*curl),.025,1.44)
  const b=clamp(pip*1.10,.035,j ? 1.65 : 1.53)
  const c=clamp(.30*w[2]+.49*b,.025,j ? 1 : .89)
  const bind=[.072,.01,-.038,-.115][j]
  const spread=lerp(v[3],w[3],.35)-bind
  const fan=clamp(spread,-.31,.31)*(1-curl)+curl*(-bind*(j ? .72 : .15))
  return {a,b,c,fan}
 })
 const a=link(metric.local,1),b=link(metric.local,2),c=link(metric.local,3)
 const fold=smoothstep((a.angleTo(b)+b.angleTo(c)-.45)/1.18,.18,.92)
 const width=metric.local[5].distanceTo(metric.local[17])
 const reach=(metric.local[4].z-metric.local[5].z)/width
 const opening=clamp(.32*(Math.atan2(a.z,a.x)-.49)+.72*reach,.08,.64)
 // Use both 3D estimates in palm widths. Projected overlap alone is
 // common for a closed fist and for fingers crossing at different depths.
 const proximity=p=>p[4].distanceTo(p[8])/p[5].distanceTo(p[17])
 const gap=Math.max(proximity(metric.local),proximity(image.local))
 const fist=smoothstep(digits[0].b,1.25,1.5)*smoothstep(digits[1].b,1,1.5)
 const pinch=(1-smoothstep(gap,.095,.34))*(1-fist)
 return {digits,fold,opening,pinch,rotation:image.rotation.slerp(metric.rotation,.32)}
}

function poseDigits(bone,side,s,pose,rest,mix,thumbContact=fittedThumb){
 const pinch=pose.pinch*mix
 for(let j=0;j<4;j++){
  const d=pose.digits[j]
  const turns=[d.a,d.b,d.c]
  const fan=(j?d.fan:lerp(d.fan,-.025,pose.pinch))*mix
  for(let k=0;k<3;k++){
   const finger=bone(side+fingers[j]+joints[k])
   const bend=j?turns[k]:lerp(turns[k],contact[k],pose.pinch)
   finger?.rotation.set(0,k?0:-s*fan,-s*lerp(rest*relaxed[j][k],bend,mix),'ZYX')
  }
 }
 // Sweep outside the bent index before opposing it. There is more
 // room for the thumb across the palm when index and middle are open.
 const f=pose.fold*mix,arc=4*f*(1-f)
 const free=i=>1-smoothstep(pose.digits[i].b*mix/1.53,.1,.8)
 const cross=free(0)*(.06+.94*free(1))*f
 const spread=pose.opening*mix*(1-f)+.39*f+.36*arc-.21*cross
 const bend=1.08*f*(2-f)-.36*cross+.035*f*(1-free(0))
 // Oppose the tips at contact without snapping the other
 // three digits to a canned gesture or translating any joint.
 const oppose=(v,target)=>lerp(v,target,pinch)
 const sweep=.22*pinch*(1-pinch)
 const [roll,fan,flex]=thumbContact
 bone(side+'Thumb'+thumb[0])?.rotation.set(oppose(.22*f+.08*cross,roll),-s*oppose(spread,fan),-s*(oppose(bend,flex)+sweep),'XYZ')
 bone(side+'Thumb'+thumb[1])?.rotation.set(oppose(.22*f,.167),s*oppose(.31*f-.21*arc+.13*cross,.201),-s*oppose(.04*f,.031),'XYZ')
 // Roll the thumb pad toward the fingers along the fitted distal axis.
 const tip=bone(side+'Thumb'+thumb[2])
 tip?.rotation.set(0,s*oppose(.85*f-.1*mix,.62),0)
 tip?.rotateOnAxis(thumbAxis[s===1?0:1],oppose(.73*f,.569))
}

// Solve orientation relative to the moving forearm. Separate pronation
// from wrist deviation so palm roll cannot bend the wrist backwards.
function wristRotation(hand,world,prior){
 const q=hand.parent.getWorldQuaternion(new Quaternion()).invert().multiply(world)
 const roll=2*Math.atan2(q.x,q.w)
 const twist=prior+Math.atan2(Math.sin(roll-prior),Math.cos(roll-prior))
 const neutral=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-roll)
 const swing=new Euler().setFromQuaternion(neutral.multiply(q),'XYZ')
 return new Euler(clamp(twist,-1.52,1.42),clamp(swing.y,-.43,.43),clamp(swing.z,-.61,.58),'XYZ')
}

// KayKit's mannequin ends at the wrist. Fill the missing finger tracks
// using the same glove closure and thumb path as tracked hands.
const fist={fold:1,opening:0,pinch:0,digits:relaxed.map((_,i)=>({a:1.16+i*.06,b:1.36,c:.85,fan:0}))}
const open={fold:0,opening:.12,pinch:0,digits:[.10,.035,-.035,-.11].map(fan=>({a:.045,b:.05,c:.046,fan}))}
export function gestureHand(bone,side,s,glove,up,tracked){
 const {weight,roll,fan,fold}=glove
 const joint=bone(side+'Hand')
 const goal=new Quaternion().setFromEuler(new Euler(roll,s*fan,-s*.09,'XYZ'))
 // Crossfade from the live fingers already posed by hand.drive. Interpolating
 // from the relaxed hand instead would pop open a tracked fist on frame one.
 const previous=new Map()
 const finger=name=>{
  const node=bone(name)
  if(node&&weight<1)previous.set(node,node.quaternion.clone())
  return node
 }
 poseDigits(finger,side,s,fold?fist:open,.19-.155*up,1)
 for(const [node,q] of previous)node.quaternion.slerp(q,1-weight)
 return ()=>{
  tracked?.()
  joint.quaternion.slerp(goal,weight)
 }
}

export function createHandDriver(bone,mitt=false){
 const thumbContact=mitt?mittThumb:fittedThumb
 let state={}
 function sample(items,aspect,wrists,now){
  const previous={}
  for(const side of sides)if(state[side]&&now-state[side].time<380)previous[side]=state[side]
  const found=assignHands(items,wrists,previous,aspect)
  for(const side of sides){
   const item=found[side]
   if(!item)continue
   const goal=measureHand(item,side==='left'?1:-1,aspect)
   if(!goal)continue
   const st=state[side]??={mix:0}
   Object.assign(st,{goal,time:now,p:item.points[0]})
  }
 }
 function drive(side,s,now,dt,ease,up,arm,enabled){
  const st=state[side]
  if(!st)return
  const active=enabled&&now-st.time<290
  const rate=1-Math.exp(-dt/(.025+ease*.11))
  st.mix=lerp(st.mix,Number(active),active?rate:1-Math.exp(-dt/.115))
  if(st.mix<.002&&!active){delete state[side];return}
  const {goal}=st
  if(!st.pose)st.pose={...goal,digits:goal.digits.map(d=>({...d})),rotation:goal.rotation.clone()}
  const {pose}=st
  pose.rotation.slerp(goal.rotation,rate)
  for(const k of ['fold','opening','pinch'])pose[k]=lerp(pose[k],goal[k],rate)
  for(let i=0;i<4;i++)for(const k of ['a','b','c','fan'])pose.digits[i][k]=lerp(pose.digits[i][k],goal.digits[i][k],rate)
  poseDigits(bone,side,s,pose,.19-.155*up,st.mix,thumbContact)
  st.aim=lerp(st.aim??0,Number(!!arm&&active),rate)
  if(st.aim<.002)return
  // Called after the arm pose, including each clearance correction.
  return ()=>{
   const hand=bone(side+'Hand')
   const wrist=wristRotation(hand,pose.rotation,st.roll??hand.rotation.x)
   st.roll=wrist.x
   hand.quaternion.slerp(new Quaternion().setFromEuler(wrist),st.aim)
  }
 }
 return {sample,drive,reset:()=>{state={}}}
}
