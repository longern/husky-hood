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
function measureBody(res){
 if(!res.landmarks.length)return null
 const p=res.landmarks[0],w=res.worldLandmarks[0]
 if(Math.min(p[11].visibility,p[12].visibility)<.49)return null
 const L=w[11],R=w[12],h=(w[23].x+w[24].x)/2,k=(w[23].z+w[24].z)/2
 const hip=Math.min(p[23].visibility,p[24].visibility)>.5
 // Mirror both shoulder axes to match the selfie head and arms.
 const angle=Math.atan2(L.y-R.y,Math.abs(L.x-R.x))
 const lean=hip?Math.atan2(.5*(L.x+R.x)-h,.55):angle
 function arm(a,b,c,side){
  if(Math.min(p[a].visibility,p[b].visibility)<.68||p[b].y>1.04||p[b].x<-.04||p[b].x>1.04)return null
  const upper=w[b].x-w[a].x,down=w[b].y-w[a].y,forward=w[a].z-w[b].z
  const elbow=Math.acos(clamp(((w[c].x-w[b].x)*upper+(w[c].y-w[b].y)*down+(w[b].z-w[c].z)*forward)/(Math.hypot(upper,down,forward)*Math.hypot(w[c].x-w[b].x,w[c].y-w[b].y,w[c].z-w[b].z)+1e-6)))
  return {swing:clamp(rad(down,side*upper),-1.39,1.47),lift:clamp(rad(forward,Math.hypot(upper,down)),-.47,1.12),flex:p[c].visibility>.58?clamp(elbow,0,2.45):.15,up:p[c].visibility>.64?clamp(.42+4*(p[b].y-p[c].y),0,1):0}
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
 return {lean:clamp(lean*.55+angle*.45,-.5,.5),yaw:clamp(rad(R.z-L.z,Math.abs(L.x-R.x)),-.8,.8),pitch:hip?clamp(rad(k-.5*(L.z+R.z),.6),-.45,.5):0,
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
