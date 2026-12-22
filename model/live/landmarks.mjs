const rad=Math.atan2
const clamp=(x,lo=-1,hi=1)=>Math.min(hi,Math.max(lo,x))
export function measureFaces(res,aspect){
 const dist=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
 if(!res.faceLandmarks.length)return null
 const p=res.faceLandmarks[0], bs=Object.fromEntries(res.faceBlendshapes[0].categories.map(c=>[c.categoryName,c.score]))
 const m=res.facialTransformationMatrixes[0].data
 const gaze=(a,b,top,low,k)=>{
  // Project the iris onto the rolling eye axis, in square pixels.
  const v=p[k], dx=(p[b].x-p[a].x)*aspect,dy=p[b].y-p[a].y
  const d=Math.max(1e-8,dx*dx+dy*dy)
  const offset=(axis,i,j)=>v[axis]-(p[i][axis]+p[j][axis])*.5
  return [(offset('x',a,b)*aspect*dx+offset('y',a,b)*dy)/d,
          (offset('y',top,low)*dx-offset('x',top,low)*aspect*dy)/d]
 }
 const g=gaze(33,133,159,145,468),h=gaze(362,263,386,374,473)
 // Give the unobstructed eye priority during a wink.
 const left=clamp(1-1.6*bs.eyeBlinkLeft,0,1)
 const right=clamp(1-1.6*bs.eyeBlinkRight,0,1)
 const aim=i=>(g[i]*right+h[i]*left)/Math.max(.15,left+right)
 const jaw=clamp(Math.max(bs.jawOpen*1.55,(dist(p[13],p[14])/Math.max(.0001,dist(p[61],p[291]))-.015)*1.66),0,1)
 const wide=(bs.mouthSmileLeft+bs.mouthSmileRight)*.5
 return {yaw:rad(m[8],m[10]),pitch:rad(-m[9],Math.hypot(m[8],m[10])),roll:rad(m[1],m[5]),
  x:1-p[1].x,y:p[1].y,eyeY:(p[33].y+p[263].y)/2,gx:clamp(-6.2*aim(0)),gy:clamp(-10*aim(1)),
  l:bs.eyeBlinkLeft,r:bs.eyeBlinkRight,jaw,wide,round:Math.max(bs.mouthFunnel,bs.mouthPucker),stretch:(bs.mouthStretchLeft+bs.mouthStretchRight)*.5,brow:bs.browInnerUp,
  angry:(bs.browDownLeft+bs.browDownRight)*.5}
}
// Selfie-space vectors. The shoulder line and the hip-to-shoulder axis
// define the chest frame even when a turn, nod and lean happen together.
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
function unit(x,y,z){
 const n=Math.hypot(x,y,z)
 return n>1e-5?{x:x/n,y:y/n,z:z/n}:null
}
const cross=(a,b)=>unit(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
// Match the YXZ orientation applied to the VRM, including for arms.
// Camera axes have all three signs reversed in the mirrored preview.
function axes({yaw,pitch,lean}){
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const sr=Math.sin(lean),cr=Math.cos(lean)
 const z={x:sy*cp,y:-sp,z:cy*cp}
 const x={x:cy*cr+sy*sp*sr,y:cp*sr,z:-sy*cr+cy*sp*sr}
 return {x,y:cross(z,x),z}
}
function chestFrame(w,hip,history,stamp){
 const l=w[11],r=w[12]
 const line=unit(l.x-r.x,l.y-r.y,l.z-r.z)??{x:1,y:0,z:0}
 const axis=k=>w[23][k]+w[24][k]-l[k]-r[k]
 let up=hip&&unit(axis('x'),axis('y'),axis('z'))
 if(history){
  if(up)history.up=up
  else if(stamp-history.at<500)up=history.up
 }
 // Keep the signed depth of the forward vector past a side profile.
 const z=(up&&cross(line,up))||unit(-line.z,0,line.x)||{x:0,y:0,z:1}
 const yaw=rad(z.x,z.z),pitch=clamp(-Math.asin(clamp(z.y)),-.45,.5)
 // The centreline determines trunk roll. A shoulder moving up relative
 // to this axis is clavicle motion, not a bend of the whole body.
 const y=up||cross(z,line)
 const horizontal={x:Math.cos(yaw),y:0,z:-Math.sin(yaw)}
 const lean=clamp(rad(-dot(y,horizontal),dot(y,cross(z,horizontal))),-.5,.5)
 const shrug=up?Math.asin(clamp(dot(line,up))):0
 return {lean,yaw,pitch,shoulders:[shrug,0,-shrug,0]}
}

// Visibility alone can be high for a joint extrapolated outside the frame.
function inFrame(point){
 return point?.x>=0&&point.x<=1&&point.y>=0&&point.y<=1
}
function reliability(point){
 if(!point||!Number.isFinite(point.x+point.y+point.visibility+(point.presence??1)))return 0
 if(!inFrame(point))return 0
 return Math.min(point.visibility,point.presence??1)
}

export function measureBody(res,history,time,joints){
 if(!res.landmarks.length||!res.worldLandmarks?.length)return null
 const p=res.landmarks[0],w=res.worldLandmarks[0]
 const score=i=>Number.isFinite(w[i]?.x+w[i]?.y+w[i]?.z)?reliability(p[i]):0
 const confidence=Math.min(score(11),score(12))
 // Hold only the last trusted chest axes during a brief occlusion. The
 // visible arm may keep moving. Never extrapolate the hidden arm or
 // use the held frame for camera fitting or to extend this deadline.
 const held=confidence<.49
 if(held&&!(history?.frame&&time-history.seen<300&&inFrame(p[11])&&inFrame(p[12])&&
    Math.max(score(11),score(12))>=.68))return null
 const pelvis=Math.min(score(23),score(24))
 const hip=pelvis>(history?.hip && time-history.at<500 ? .50 : .66)
 if(history){
  history.hip=hip
  if(hip&&!held)history.at=time
 }
 const frame=held?history.frame:joints??chestFrame(w,hip,history,time)
 if(history&&!held){history.frame=frame;history.seen=time}
 const {x,y,z}=axes(frame)
 const across=k=>w[23][k]-w[24][k]
 let pelvisYaw
 if(hip){
  pelvisYaw=frame.pelvisYaw
  if(pelvisYaw===undefined&&Math.hypot(across('x'),across('z'))>.06)pelvisYaw=rad(-across('z'),across('x'))
 }
 const turn=pelvisYaw??frame.yaw,cos=Math.cos(turn),sin=Math.sin(turn)
 // Only a few paired image/world positions are needed for camera fitting.
 const anchors=[]
 for(const i of [11,12,23,24,0,7,8,13,14,25,26]){
  if(score(i)<.5||(!hip&&(i===23||i===24)))continue
  anchors.push({id:i,u:p[i].x,v:p[i].y,x:w[i].x,y:w[i].y,z:w[i].z,score:score(i)})
 }
 function arm(a,b,c,side){
  if(Math.min(score(a),score(b))<.68)return null
  // Both segments inherit the chest rotation from the skeleton. Resolve
  // them here, before smoothing or calibration, in that same local frame.
  const segment=(u,v)=>unit(w[u].x-w[v].x,w[u].y-w[v].y,w[u].z-w[v].z)
  const d=segment(a,b)
  if(!d)return null
  const dx=-side*dot(d,x),dy=dot(d,y),dz=clamp(dot(d,z))
  // Near a straight reach at the camera the projected direction can
  // reverse between samples. Regularize the ambiguous forward pole.
  const swing=clamp(rad(-dy,Math.max(.06,dx)),-1.39,1.47),lift=Math.asin(dz)
  const fore=score(c)>.58&&segment(b,c)
  if(!fore)return {swing,lift,flex:.2,turn:0,up:0}
  const flex=Math.acos(clamp(dot(d,fore)))
  // Project the wrist onto the two directions perpendicular to the
  // humerus. Height alone cannot distinguish a wave from reaching in.
  const fx=-side*dot(fore,x),fy=dot(fore,y),fz=dot(fore,z)
  const sa=Math.sin(swing),ca=Math.cos(swing)
  const rise=sa*fx+ca*fy
  const depth=(sa*fy-ca*fx)*dz+Math.cos(lift)*fz
  const turn=rad(rise,Math.max(.06,depth))
  return {swing,lift,flex:clamp(flex,0,2.45),turn,up:clamp(.42+fy,0,1)}
 }
 function leg(a,b,c,toe,side){
  const visible=i=>score(i)>.68
  if(!hip||![a,b,c].every(visible))return null
  // Thigh angles are local to the turning pelvis.
  const segment=(i,j)=>{
   const x=w[j].x-w[i].x,z=w[j].z-w[i].z
   return [cos*x-sin*z,w[j].y-w[i].y,-sin*x-cos*z]
  }
  const [u,v,f]=segment(a,b),[du,dv,df]=segment(b,c)
  const len=Math.hypot(u,v,f)*Math.hypot(du,dv,df)
  if(len<.035)return null
  const knee=Math.acos(clamp((u*du+v*dv+f*df)/len))
  const foot=visible(toe)?rad(w[toe].y-w[c].y,Math.hypot(w[toe].x-w[c].x,w[toe].z-w[c].z))-.28:0
  // The projected thigh shortens during a squat. Include depth when
  // measuring lateral spread so a forward knee doesn't splay the foot.
  return {hip:rad(f,Math.hypot(u,v)),open:rad(side*u,Math.hypot(v,f))-.09,knee,foot}
 }
 // Keep image-space wrists for assigning crossed hands to the pose.
 const wrist=i=>score(i)>.58?{x:p[i].x,y:p[i].y}:null
 return {...frame,pelvisYaw,hip,held,confidence,pelvis,anchors,wrists:{left:wrist(16),right:wrist(15)},
 left:arm(12,14,16,-1),right:arm(11,13,15,1),
 legs:[leg(24,26,28,32,-1),leg(23,25,27,31,1)]}
}
