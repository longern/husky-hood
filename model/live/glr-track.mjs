// All state lives in a single capture worker. A new camera session or
// model switch creates a fresh tracker and drops the previous identity.
import {lockIdentity} from './glr-pose.mjs'
import {fitExpressions} from './gnm-xr.mjs'
import {measureGLR} from './glr-face.mjs'

const anchors=[175,546,186,557]
function alignment(a,b){
 // Similarity from the inner and outer canthi. Compensate the face crop
 // before measuring local innovations, including scale and in-plane roll.
 let x=0,y=0,u=0,v=0
 for(const i of anchors){x+=a[2*i]/4;y+=a[2*i+1]/4;u+=b[2*i]/4;v+=b[2*i+1]/4}
 let den=0,dot=0,cross=0
 for(const i of anchors){
  const dx=a[2*i]-x,dy=a[2*i+1]-y,du=b[2*i]-u,dv=b[2*i+1]-v
  den+=dx*dx+dy*dy
  dot+=du*dx+dv*dy;cross+=dv*dx-du*dy
 }
 const c=dot/den,s=cross/den
 if(!(c>.68&&c<1.42&&Math.abs(s)<.45))return
 return {a:c,b:s,x:u-c*x+s*y,y:v-s*x-c*y}
}

function stabilize(xy,variance,history){
 const {a,b,x,y}=history.align,prev=history.xy
 const points=new Float32Array(xy.length)
 const short=Math.exp(-history.dt/44),long=Math.exp(-history.dt/120)
 for(let i=0;i<variance.length;i++){
  const j=2*i,px=prev[j],py=prev[j+1]
  const dx=a*px-b*py+x-xy[j],dy=b*px+a*py+y-xy[j+1]
  const noise=Math.min(variance[i],160)
  const lid=(i>=170&&i<=186)||(i>=541&&i<=557)
  const fast=(dx*dx+dy*dy)/((lid?1:6)+noise*.55)
  // Let large deliberate changes (especially blinks) through immediately.
  // Never assign confidence to a hidden point based on an old estimate.
  const keep=(short+(long-short)*noise/(noise+16))/(1+fast)
  points[j]=xy[j]+keep*dx;points[j+1]=xy[j+1]+keep*dy
 }
 return points
}

export function createGlrTracker(gnm=false){
 let previous,fixed
 return {
  calibrate(identity,reference){
   fixed=lockIdentity(identity)
   if(fixed&&gnm&&reference)fixed.reference=reference
   previous=null
  },
  clear(){previous=null},
  measure(xy,variance,roi,inspect,time,rgb){
   const dt=time-previous?.time
   const align=dt>0&&dt<250&&alignment(previous.xy,xy)
   const state=align?{...previous,align,dt}:{fixed}
   const filtered=align?stabilize(xy,variance,state):xy
   const sample=measureGLR(filtered,variance,roi,inspect,state,rgb)
   if(gnm&&sample)sample.xr=fitExpressions(state.fit,filtered,variance,state,sample.tongue.tracked)
   previous=sample?{time,fixed,last:state.fit,xy:filtered.slice(),tongue:sample.tongue}:null
   return sample
  }
 }
}
