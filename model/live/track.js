import {measureBody,measureFaces} from './landmarks.mjs'
// One in-flight frame. Upload once for both WebGPU pipelines.
let nets,lastPose=-1000
let history={}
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
   if(b&&e.data.refine)self.postMessage({f,b,time,frame,points:pose.landmarks[0]},[frame])
   else self.postMessage({f,b,time})
  }
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
