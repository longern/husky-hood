// A dedicated CPU worker for the two MediaPipe pipelines. No image leaves this browser.
let face,pose,lastPose=-1000
const rad=Math.atan2
const clamp=(x,lo=-1,hi=1)=>Math.min(hi,Math.max(lo,x))
function measureFaces(res,aspect){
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
  x:1-p[1].x,y:p[1].y,gx:clamp(-6.2*aim(0)),gy:clamp(-10*aim(1)),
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
function chestFrame(w,hip){
 const l=w[11],r=w[12]
 const x=unit(l.x-r.x,l.y-r.y,l.z-r.z)??{x:1,y:0,z:0}
 const axis=k=>w[23][k]+w[24][k]-l[k]-r[k]
 const up=hip&&unit(axis('x'),axis('y'),axis('z'))
 // Waist outside a half-body shot: keep yaw and roll from the shoulder
 // line, and avoid inferring a forward bend from an invisible pelvis.
 const z=(up&&cross(x,up))||unit(-x.z,0,x.x)||{x:0,y:0,z:1}
 const y=cross(z,x)
 return {x,y,z,lean:clamp(rad(x.y,y.y),-.5,.5),
  yaw:clamp(rad(z.x,Math.abs(z.z)),-.8,.8),pitch:clamp(-Math.asin(clamp(z.y)),-.45,.5)}
}
function measureBody(res){
 if(!res.landmarks.length||!res.worldLandmarks?.length)return null
 const p=res.landmarks[0],w=res.worldLandmarks[0]
 if(Math.min(p[11].visibility,p[12].visibility)<.49)return null
 const hip=Math.min(p[23].visibility,p[24].visibility)>.5
 const {x,y,z,lean,yaw,pitch}=chestFrame(w,hip)
 function arm(a,b,c,side){
  if(Math.min(p[a].visibility,p[b].visibility)<.68||p[b].y>1.04||p[b].x<-.04||p[b].x>1.04)return null
  // Both segments inherit the chest rotation from the skeleton. Resolve
  // them here, before smoothing or calibration, in that same local frame.
  const segment=(u,v)=>unit(w[u].x-w[v].x,w[u].y-w[v].y,w[u].z-w[v].z)
  const d=segment(a,b)
  if(!d)return null
  const dx=-side*dot(d,x),dy=dot(d,y),dz=clamp(dot(d,z))
  // Near a straight reach at the camera the projected direction can
  // reverse between samples. Regularize the ambiguous forward pole.
  const swing=clamp(rad(-dy,Math.max(.06,dx)),-1.39,1.47),lift=Math.asin(dz)
  const fore=p[c].visibility>.58&&segment(b,c)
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
  const visible=i=>Number.isFinite(p[i]?.visibility)&&p[i].visibility>.68&&
                      p[i].y<1.02&&p[i].y>0&&p[i].x>-.02&&p[i].x<1.02
  if(!hip||![a,b,c].every(visible))return null
  const u=w[b].x-w[a].x,v=w[b].y-w[a].y,f=w[a].z-w[b].z
  const du=w[c].x-w[b].x,dv=w[c].y-w[b].y,df=w[b].z-w[c].z
  const len=Math.hypot(u,v,f)*Math.hypot(du,dv,df)
  if(len<.035)return null
  const knee=Math.acos(clamp((u*du+v*dv+f*df)/len))
  const foot=visible(toe)?rad(w[toe].y-w[c].y,Math.hypot(w[toe].x-w[c].x,w[toe].z-w[c].z))-.28:0
  // The projected thigh shortens during a squat. Include depth when
  // measuring lateral spread so a forward knee doesn't splay the foot.
  return {hip:rad(f,Math.hypot(u,v)),open:rad(side*u,Math.hypot(v,f))-.09,knee,foot}
 }
 return {lean,yaw,pitch,
 left:arm(12,14,16,-1),right:arm(11,13,15,1),
 legs:[leg(24,26,28,32,-1),leg(23,25,27,31,1)]}
}
self.onmessage=async e=>{
 const {init,frame,time}=e.data
 try{
  if(init){
   const {FaceLandmarker,PoseLandmarker}=await import(init.vision)
   const files={wasmLoaderPath:init.loader,wasmBinaryPath:init.binary}
   const base=buf=>({baseOptions:{modelAssetBuffer:new Uint8Array(buf),delegate:'CPU'},runningMode:'VIDEO',minTrackingConfidence:.48})
   face=await FaceLandmarker.createFromOptions(files,{...base(init.face),numFaces:1,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true,minFaceDetectionConfidence:.46})
   pose=await PoseLandmarker.createFromOptions(files,{...base(init.pose),numPoses:1,minPoseDetectionConfidence:.46,outputSegmentationMasks:false})
   self.postMessage({ready:true})
  }else{
   const f=measureFaces(face.detectForVideo(frame,time),frame.width/frame.height)
   const run=time-lastPose>72
   const b=run?measureBody(pose.detectForVideo(frame,time)):undefined
   if(run)lastPose=time
   self.postMessage({f,b,time})
  }
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
