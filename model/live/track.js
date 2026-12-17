// A dedicated CPU worker for the two MediaPipe pipelines. No image leaves this browser.
let face,pose,lastPose=-1000
const rad=Math.atan2
const clamp=(x,lo=-1,hi=1)=>Math.min(hi,Math.max(lo,x))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function measureFaces(res){
 if(!res.faceLandmarks.length)return null
 const p=res.faceLandmarks[0], bs=Object.fromEntries(res.faceBlendshapes[0].categories.map(c=>[c.categoryName,c.score]))
 const m=res.facialTransformationMatrixes[0].data
 const gaze=(a,b,top,low,k)=>{
  const v=p[k],h=dist(p[a],p[b])
  return [(v.x-(p[a].x+p[b].x)*.5)/h,(v.y-(p[top].y+p[low].y)*.5)/h]
 }
 const g=gaze(33,133,159,145,468),h=gaze(362,263,386,374,473)
 const jaw=clamp(Math.max(bs.jawOpen*1.55,(dist(p[13],p[14])/dist(p[61],p[291])-.015)*1.66),0,1)
 const wide=(bs.mouthSmileLeft+bs.mouthSmileRight)*.5
 return {yaw:rad(m[8],m[10]),pitch:rad(-m[9],Math.hypot(m[8],m[10])),roll:rad(m[1],m[5]),
  x:1-p[1].x,y:p[1].y,gx:clamp(-3.1*(g[0]+h[0])),gy:clamp(-5.0*(g[1]+h[1])),
  l:bs.eyeBlinkLeft,r:bs.eyeBlinkRight,jaw,wide,round:Math.max(bs.mouthFunnel,bs.mouthPucker),stretch:(bs.mouthStretchLeft+bs.mouthStretchRight)*.5,brow:bs.browInnerUp,
  angry:(bs.browDownLeft+bs.browDownRight)*.5}
}
function measureBody(res){
 if(!res.landmarks.length)return null
 const p=res.landmarks[0],w=res.worldLandmarks[0]
 if(Math.min(p[11].visibility,p[12].visibility)<.49)return null
 const L=w[11],R=w[12],h=(w[23].x+w[24].x)/2,k=(w[23].z+w[24].z)/2
 const hip=Math.min(p[23].visibility,p[24].visibility)>.5
 const angle=Math.atan2(-(L.y-R.y),Math.abs(L.x-R.x))
 const lean=hip?Math.atan2(.5*(L.x+R.x)-h,.55):angle
 function arm(a,b,c,side){
  if(Math.min(p[a].visibility,p[b].visibility)<.68||p[b].y>1.04||p[b].x<-.04||p[b].x>1.04)return null
  const upper=w[b].x-w[a].x,down=w[b].y-w[a].y,forward=w[a].z-w[b].z
  const elbow=Math.acos(clamp(((w[c].x-w[b].x)*upper+(w[c].y-w[b].y)*down+(w[b].z-w[c].z)*forward)/(Math.hypot(upper,down,forward)*Math.hypot(w[c].x-w[b].x,w[c].y-w[b].y,w[c].z-w[b].z)+1e-6)))
  return {swing:clamp(rad(down,side*upper),-1.39,1.47),lift:clamp(rad(forward,Math.hypot(upper,down)),-.47,1.12),flex:p[c].visibility>.58?clamp(elbow,0,2.45):.15,up:p[c].visibility>.64?clamp(.42+4*(p[b].y-p[c].y),0,1):0}
 }
 return {lean:clamp(lean*.55+angle*.45,-.5,.5),yaw:clamp(rad(L.z-R.z,Math.abs(L.x-R.x)),-.8,.8),pitch:hip?clamp(rad(k-.5*(L.z+R.z),.6),-.45,.5):0,
 left:arm(12,14,16,-1),right:arm(11,13,15,1)}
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
   const f=measureFaces(face.detectForVideo(frame,time))
   const run=time-lastPose>72
   const b=run?measureBody(pose.detectForVideo(frame,time)):undefined
   if(run)lastPose=time
   self.postMessage({f,b,time})
  }
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
