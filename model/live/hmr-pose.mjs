import {mhrTorso} from './mhr-torso.mjs'
import {measureBody} from './landmarks.mjs'

// MHR70 -> the subset of MediaPipe indices consumed by our rig. Hand and
// face expressions keep their dedicated trackers. Wrist order is asymmetric.
const pairs=[[0,0],[7,3],[8,4],[11,5],[12,6],[13,7],[14,8],[15,62],[16,41],
 [23,9],[24,10],[25,11],[26,12],[27,13],[28,14],[29,17],[30,20],[31,15],[32,18]]
const visible=p=>p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&Math.min(p.visibility,p.presence??1)>.45

// The fit-1 graph expects a tight detector box, not a square MediaPipe ROI.
// Include head and shoe margins absent from the landmark envelope.
export function personBox(points,w,h,previous){
 const pixel=i=>[points[i].x*w,points[i].y*h]
 const valid=points.filter(visible)
 if(!visible(points[11])||!visible(points[12])||valid.length<3)return null
 const [lx,ly]=pixel(11),[rx,ry]=pixel(12)
 const span=Math.max(Math.hypot(lx-rx,ly-ry),.055*Math.max(w,h))
 const xs=valid.map(p=>p.x*w),ys=valid.map(p=>p.y*h)
 const left=Math.max(0,Math.min(...xs)-span*.14)
 const right=Math.min(w,Math.max(...xs)+span*.14)
 const top=Math.max(0,Math.min(...ys)-span*.36)
 const lowerVisible=[27,28,29,30,31,32].some(i=>visible(points[i]))
 const bottom=lowerVisible?Math.min(h,Math.max(...ys)+span*.11):h
 const box={x:(left+right)/2,y:(top+bottom)/2,size:Math.max(right-left,bottom-top)}
 if(!(box.size>24))return null
 if(previous){
  const change=Math.max(Math.hypot(box.x-previous.x,box.y-previous.y),Math.abs(box.size-previous.size))/previous.size
  if(change<.012)return previous
  const gain=Math.min(1,.25+change*5)
  for(const k of ['x','y','size'])box[k]=previous[k]+gain*(box[k]-previous[k])
 }
 return box
}

// Match InstantHMR v1.1 _estimate_fit and _crop with cliff_focal=true.
export function fitInputs({x,y,size},w,h,lens){
 const f=Math.max(w,h)/(2*Math.tan(lens*Math.PI/360))
 const side=size*.9/.866,half=side*.6
 const left=Math.floor(x-half),top=Math.floor(y-half)
 return {cliff_cond:[Math.atan((x-w/2)/f),Math.atan((y-h/2)/f),side/f],
  crop_box:[left,top,Math.ceil(x+half)-left,Math.ceil(y+half)-top],cam:[f,w/2,h/2]}
}

export function decodeHMR({xy,xyz,translation,parameters},points,width,height,history,time){
 if(xy.length!==140||xyz.length!==210||translation.length!==3||
    !xy.every(Number.isFinite)||!xyz.every(Number.isFinite)||!translation.every(Number.isFinite)){
  throw Error('Invalid InstantHMR output')
 }
 if(translation[2]<=0)return null
 const mapped=Array(33),world=Array(33)
 // HMR does not output per-joint visibility. Only trust in-frame joints
 // supported by the same subject in the original crop.
 for(const [i,j] of pairs){
  const p=points[i]
  const x=xy[2*j]/width,y=xy[2*j+1]/height
  mapped[i]={x,y,visibility:visible(p)?Math.min(p.visibility,p.presence??1):0}
  world[i]={x:xyz[3*j],y:xyz[3*j+1],z:xyz[3*j+2]}
 }
 const a=world[11],b=world[12]
 const span=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
 if(span<.16||span>.68)return null
 const ref=Math.max(.09*Math.max(width,height),
  Math.hypot((points[11].x-points[12].x)*width,(points[11].y-points[12].y)*height))
 for(const i of [11,12]){
  const d=Math.hypot((mapped[i].x-points[i].x)*width,(mapped[i].y-points[i].y)*height)
  if(d>ref*.75)return null
 }
 const joints=parameters&&mhrTorso(parameters)
 const body=measureBody({landmarks:[mapped],worldLandmarks:[world]},history,time,joints)
 if(body)body.aspect=width/height
 return body
}
