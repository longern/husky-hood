import {measureBody,measureFaces} from './landmarks.mjs'
// One in-flight frame. Upload once for both WebGPU pipelines.
let nets,lastPose=-1000
let history={},lastCrop
// GLR receives an upright square with black padding. The short-range
// detector supplies only a box. No 478-point or blendshape pass runs here.
function faceCrop(frame,box,time,epoch){
 if(!box){lastCrop=null;return null}
 const size=Math.round(box.size*1.10)
 if(size<40||size>2*Math.max(frame.width,frame.height))return null
 // Ignore sub-percent detector jitter before resizing to 448 pixels.
 // Anchor to the last crop actually sent, so slow motion accumulates.
 const old=lastCrop
 if(old&&epoch===old.epoch&&time-old.time<250&&frame.width===old.width&&frame.height===old.roi.height&&
    Math.hypot(box.x-old.x,box.y-old.y)<.008*size&&Math.abs(size-old.roi.size)<.012*size){
  old.time=time
  return old.roi
 }
 const roi={left:Math.round(box.x-size/2),top:Math.round(box.y-size/2),size,height:frame.height}
 lastCrop={x:box.x,y:box.y,width:frame.width,roi,time,epoch}
 return roi
}
self.onmessage=async e=>{
 const {init,frame,time}=e.data
 try{
  if(init){
   const {createTrackers}=await import(init.vision)
   nets=await createTrackers(init,error=>self.postMessage({error}))
   self.postMessage({ready:true})
  }else{
   const {replacement}=e.data
   if(replacement){
    nets.setPose(replacement.graph)
    history={}
   }
   nets.upload(frame)
   const {mode,epoch,graphs}=e.data
   if(graphs)nets.installFace(graphs)
   if(mode==='glr'){
    // Forward the crop before pose estimation to overlap the two workers.
    const roi=faceCrop(frame,await nets.locate(frame),time,epoch)
    const crop=roi?await createImageBitmap(frame,roi.left,roi.top,roi.size,roi.size,
     {resizeWidth:448,resizeHeight:448,resizeQuality:'low'}):null
    self.postMessage({crop,time,epoch,roi},crop?[crop]:[])
   }
   const face=mode==='mediapipe'?await nets.face(frame,time):null
   const f=face?measureFaces(face,frame.width/frame.height):null
   const run=!!nets.pose&&(e.data.poseDue??(time-lastPose>72))
   const pose=run?await nets.pose(frame,time):null
   if(time-lastPose>750||history.width!==frame.width||history.height!==frame.height)
    history={width:frame.width,height:frame.height}
   const b=pose?measureBody(pose,history,time):run?null:undefined
   if(b)b.aspect=frame.width/frame.height
   if(run)lastPose=time
   // Send the original frame with its own landmarks, never the next
   // video frame. The independent HMR worker can skip frames freely.
   const result={f,b,time,epoch,mode,poseModel:replacement?.name},transfer=[]
   if(b&&!b.held&&e.data.refine){
    result.frame=frame
    result.points=pose.landmarks[0]
    transfer.push(frame)
   }
   self.postMessage(result,transfer)
  }
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
