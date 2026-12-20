import {measureBody,measureFaces} from './landmarks.mjs'
// One in-flight frame. Upload once for both WebGPU pipelines.
let nets,lastPose=-1000
let history={}
// Square GLR v4 ROI with 20% margin on each side. Crop the same frame
// used by MediaPipe, leaving the full bitmap available for InstantHMR.
function faceCrop(frame,points){
 let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
 for(const p of points){
  x=Math.min(x,p.x);r=Math.max(r,p.x)
  y=Math.min(y,p.y);b=Math.max(b,p.y)
 }
 const size=Math.round(1.4*Math.max((r-x)*frame.width,(b-y)*frame.height))
 if(size<40||size>2*Math.max(frame.width,frame.height))return null
 return createImageBitmap(frame,Math.round(((x+r)*frame.width-size)/2),
  Math.round(((y+b)*frame.height-size)/2),size,size,{resizeWidth:448,resizeHeight:448,resizeQuality:'low'})
}
self.onmessage=async e=>{
 const {init,frame,time}=e.data
 try{
  if(init){
   const {createTrackers}=await import(init.vision)
   nets=await createTrackers({face:init.face,pose:init.pose},error=>self.postMessage({error}))
   self.postMessage({ready:true})
  }else{
   nets.upload(frame)
   const face=await nets.face(frame,time)
   const f=face?measureFaces(face,frame.width/frame.height):null
   const run=time-lastPose>72
   const pose=run?await nets.pose(frame,time):null
   if(time-lastPose>750||history.width!==frame.width||history.height!==frame.height)
    history={width:frame.width,height:frame.height}
   const b=pose?measureBody(pose,history,time):run?null:undefined
   if(b)b.aspect=frame.width/frame.height
   if(run)lastPose=time
   // Send the original frame with its own landmarks, never the next
   // video frame. The independent HMR worker can skip frames freely.
   const result={f,b,time},transfer=[]
   if(f&&e.data.glr){
    try{
     result.crop=await faceCrop(frame,face.faceLandmarks[0])
     if(result.crop)transfer.push(result.crop)
    }catch(e){result.cropError=String(e)}
   }
   if(b&&e.data.refine){
    result.frame=frame
    result.points=pose.landmarks[0]
    transfer.push(frame)
   }
   self.postMessage(result,transfer)
  }
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
