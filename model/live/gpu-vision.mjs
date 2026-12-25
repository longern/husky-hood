import {createEngine} from './gpu-net.mjs'
import {unpackTask} from './gpu-graph.mjs'
import {faceResult} from './gpu-face.mjs'

const sigmoid=x=>1/(1+Math.exp(-x))
const direction=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
const dimensions={face:128,pose:224,hand:192}
const sizes={face:256,pose:256,hand:224}
function overlap(a,b){
 const dx=Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2)
 const dy=Math.min(a.y+a.h/2,b.y+b.h/2)-Math.max(a.y-a.h/2,b.y-b.h/2)
 const area=Math.max(0,dx)*Math.max(0,dy)
 return area/(a.w*a.h+b.w*b.h-area)
}

function poseRegion(hip,top){
 return {x:hip.x,y:hip.y,size:2.5*Math.hypot(top.x-hip.x,top.y-hip.y),angle:direction(hip,top)+Math.PI/2}
}
function region(kind,{x,y,w,h,keys}){
 if(kind==='pose')return poseRegion(keys[0],keys[1])
 if(kind==='face')return {x,y,size:1.5*Math.max(w,h),angle:direction(keys[0],keys[1])}
 const angle=direction(keys[0],keys[2])+Math.PI/2
 return {x:x+.5*h*Math.sin(angle),y:y-.5*h*Math.cos(angle),size:2.6*Math.max(w,h),angle}
}

// Fixed-size SSD anchors. Decode in pixels of the original video, removing
// the square detector's letterbox. Merge overlapping candidates by score.
function detections(kind,boxes,scores,width,height){
 const size=dimensions[kind],scale=Math.max(width,height)/size
 const n=boxes.length/scores.length
 const candidates=[]
 let idx=0
 const strides=kind==='pose'?[8,16,32]:[8,16]
 for(const stride of strides){
  const repeat=stride===strides.at(-1)?6:2
  const cells=size/stride
  for(let y=0;y<cells;y++)for(let x=0;x<cells;x++)for(let a=0;a<repeat;a++,idx++){
   const score=sigmoid(scores[idx])
   if(!(score>=(kind==='face'?.46:.48)))continue
   const i=idx*n
   const cx=width*.5+((x+.5)*stride-size*.5)*scale
   const cy=height*.5+((y+.5)*stride-size*.5)*scale
   const keys=[]
   for(let k=4;k<n;k+=2)keys.push({x:cx+boxes[i+k]*scale,y:cy+boxes[i+k+1]*scale})
   candidates.push({score,x:cx+boxes[i]*scale,y:cy+boxes[i+1]*scale,w:boxes[i+2]*scale,h:boxes[i+3]*scale,keys})
  }
 }
 candidates.sort((a,b)=>b.score-a.score)
 const result=[]
 while(candidates.length && result.length<(kind==='hand'?2:1)){
  const first=candidates.shift(),near=[first]
  for(let j=candidates.length-1;j>=0;j--)if(overlap(first,candidates[j])>.3)near.push(...candidates.splice(j,1))
  const total=near.reduce((s,b)=>s+b.score,0)
  const avg=fn=>near.reduce((v,b)=>v+b.score*fn(b),0)/total
  result.push(region(kind,{x:avg(b=>b.x),y:avg(b=>b.y),w:avg(b=>b.w),h:avg(b=>b.h),
   keys:first.keys.map((_,i)=>({x:avg(b=>b.keys[i].x),y:avg(b=>b.keys[i].y)}))}))
 }
 return result
}

// Re-cropping a static person around the two predicted auxiliary points
// shifts the next network input. Ignore small changes, but reacquire quickly
// during a real step, zoom or rotation. Interpolate angles across ±pi.
export function poseCrop(roi,next,ms){
 const dx=next.x-roi.x,dy=next.y-roi.y
 const turn=next.angle-roi.angle,da=Math.atan2(Math.sin(turn),Math.cos(turn))
 const ds=next.size/roi.size-1
 const amount=Math.max(Math.hypot(dx,dy)/roi.size,Math.abs(ds)*.45,Math.abs(da)*.28)
 if(amount<.008)return roi
 const fast=Math.min(1,(amount-.008)/.05)
 const gain=1-Math.exp(-Math.min(220,ms)/(.01+170*(1-fast)**2))
 return {x:roi.x+dx*gain,y:roi.y+dy*gain,size:roi.size*(1+ds*gain),angle:roi.angle+da*gain}
}

function nextRegion(kind,p){
 if(kind==='pose')return poseRegion(p[33],p[34])
 const hand=kind==='hand'
 const angle=hand?direction(p[0],p[9])+Math.PI/2:direction(p[33],p[263])
 const c=Math.cos(angle),s=Math.sin(angle)
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 for(const point of p){
  const x=hand?c*point.x+s*point.y:point.x
  const y=hand?c*point.y-s*point.x:point.y
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 const x=(left+right)/2,y=(top+bottom)/2,size=Math.max(right-left,bottom-top)
 if(!hand)return {x,y,size:size*1.5,angle}
 const cy=y-.1*(bottom-top)
 return {x:c*x-s*cy,y:s*x+c*cy,size:2*size,angle}
}
function project(kind,roi,coords,world,width,height){
 const c=Math.cos(roi.angle),s=Math.sin(roi.angle)
 const step=kind==='pose'?5:3,dim=sizes[kind],scale=roi.size/dim
 const pixels=[],points=[],metric=[]
 for(let k=0;k<coords.length;k+=step){
  const u=(coords[k]-dim/2)*scale,v=(coords[k+1]-dim/2)*scale
  const x=roi.x+c*u-s*v,y=roi.y+s*u+c*v
  const z=coords[k+2]*scale/(kind==='hand'?.4:1)
  const visibility=step===5?sigmoid(coords[k+3]):1
  pixels.push({x,y})
  const point={x:x/width,y:y/height,z:z/width,visibility}
  if(step===5)point.presence=sigmoid(coords[k+4])
  points.push(point)
  if(world){
   const j=metric.length*3
   metric.push({x:c*world[j]-s*world[j+1],y:s*world[j]+c*world[j+1],z:world[j+2],visibility})
  }
 }
 return {points,metric,next:nextRegion(kind,pixels)}
}

function tracker(engine,kind,files,detector){
 const make=suffix=>engine.network(kind+suffix,files[kind+suffix])
 const detect=detector??make('_detector')
 let marks=make('_landmarks_detector')
 const blend=kind==='face'?make('_blendshapes'):null
 let regions=[],lastSearch=-Infinity,lastFrame=-Infinity,frameSize=0
 async function track(frame,time){
  const {width,height}=frame,extent=Math.max(width,height)
  const found=[]
  const elapsed=time-lastFrame
  if(elapsed>650||width*65536+height!==frameSize)regions=[]
  lastFrame=time;frameSize=width*65536+height
  // Reuse previous landmarks. Occasionally look for a second hand.
  if(!regions.length || (kind==='hand'&&regions.length<2&&time-lastSearch>230)){
   lastSearch=time
   const result=await detect({x:width/2,y:height/2,size:extent,signed:kind!=='hand',black:true})
   const candidates=detections(kind,...result,width,height)
   if(candidates.length>regions.length)regions=candidates
  }
  const current=regions
  regions=[]
  for(const roi of current){
   if(!(roi.size>8&&roi.size<extent*8))continue
   const [coords,presence,extra,world]=await marks(roi)
   const confidence=kind==='face'?sigmoid(presence[0]):presence[0]
   if(!(confidence>=.48))continue
   const {points,metric,next}=project(kind,roi,coords,kind==='pose'?extra:world,width,height)
   if(!Number.isFinite(next.x+next.y+next.size+next.angle))continue
   regions.push(kind==='pose'?poseCrop(roi,next,elapsed):next)
   if(kind==='face')return faceResult(blend,points,width,height)
   if(kind==='pose')return {landmarks:[points.slice(0,33)],worldLandmarks:[metric.slice(0,33)]}
   const right=extra[0]
   found.push({points,world:metric,label:right>.5?'Right':'Left',score:Math.max(right,1-right)})
  }
  return kind==='hand'?found:null
 }
 // Swap between frames, preserving the subject crop and the other trackers.
 track.replace=graph=>{
  const next=engine.network(kind+'_landmarks_detector',new DataView(graph))
  marks.dispose()
  marks=next
 }
 return track
}

export async function createTrackers(models,onError){
 const engine=await createEngine(onError)
 const trackers={upload:engine.upload,dispose:engine.dispose}
 for(const kind of ['pose','hand']){
  if(models[kind])trackers[kind]=tracker(engine,kind,unpackTask(models[kind]))
 }
 if(models.person){
  // A face-only session can opt into pose later without rebuilding the
  // shared WebGPU engine or interrupting an active face tracker.
  trackers.setPose=graph=>{
   if(trackers.pose)trackers.pose.replace(graph)
   else trackers.pose=tracker(engine,'pose',{
    pose_detector:new DataView(models.person),pose_landmarks_detector:new DataView(graph)
   })
  }
  if(models.landmarks)trackers.setPose(models.landmarks)
 }
 if(models.locator){
  const detect=engine.network('face_detector',new DataView(models.locator))
  trackers.locate=async({width,height})=>{
   const result=await detect({x:width/2,y:height/2,size:Math.max(width,height),signed:true,black:true})
   return detections('face',...result,width,height)[0]
  }
  trackers.installFace=({facemesh,blend})=>{
   trackers.face=tracker(engine,'face',{
    face_landmarks_detector:new DataView(facemesh),face_blendshapes:new DataView(blend)
   },detect)
  }
 }
 return trackers
}
