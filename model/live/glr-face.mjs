import {fitHead} from './glr-pose.mjs'

// Indices are positions in Google's GLR v4 dense_663_with_tongue array,
// not GNM mesh vertex numbers. Input pixels are unmirrored.
const left={corners:[186,175],lids:[[183,180],[170,179],[171,178],[172,177]],iris:291}
const right={corners:[546,557],lids:[[554,551],[541,550],[542,549],[543,548]],iris:647}
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo))

// The lip plane moves with the human jaw. One third of the S18 travel
// places the tongue tip on its own plane. Uncertainty gates detection,
// never scales this reference or invents protrusion from mouth colour.
export function tongueTravel(distance){
 if(distance<=-2)return ramp(distance,-6,-2)/3
 return (1+2*ramp(distance,2,20))/3
}

// Signed bend of the tongue dorsum in head space. Each section combines
// corresponding left, centre, right observations to suppress lateral tilt.
export function tongueAxes(p){
 const avg=(i,j,k,d)=>(p[3*i+d]+2*p[3*j+d]+p[3*k+d])/4
 const x=avg(381,393,721,0)-(p[3*226]+p[3*233])/2
 const y=avg(381,393,721,1)-p[3*233+1]
 const span=Math.max(10,p[3*226+1]-p[3*233+1])
 const deflect=(v,dead,limit)=>Math.sign(v)*ramp(Math.abs(v),dead,limit)
 const side=deflect(x,2,16)
 const height=deflect(y-.23*span,1.7,Math.max(10,.62*span))
 const base=[371,373,715],mid=[388,386,726],end=[383,391,723]
 const angle=(a,b)=>{
  const delta=d=>avg(...b,d)-avg(...a,d)
  return Math.atan2(delta(1),Math.hypot(delta(0),delta(2)))
 }
 // Remove the normal round-over of the distal edge. A rigidly raised
 // tongue rotates both segments together, leaving the bend unchanged.
 const curl=deflect(angle(mid,end)-angle(base,mid)+.15,.13,.76)
 return {side,height,curl}
}

function tongue(fit,variance,span,previous){
 const {points,plane,confidence,sensitivity,assisted,retracted}=fit
 const {valid,tip,distance}=plane
 const sigma=Math.sqrt(variance[tip])*90/span
 // Enter and leave the uncertain region at different levels. Require
 // strong evidence to acquire a protrusion, tolerate small fluctuations
 // only while the same visible tip is being tracked.
 const held=previous?.tracked&&previous.out>0&&distance> -6
 const weak=!assisted&&sensitivity>(held?11:10)
 const hidden=confidence<(held ? .043 : .055)||sigma>(held?16:13)
 if(!valid||plane.gap<4||hidden||Math.abs(fit.yaw)>1.05||fit.error>4||weak||retracted)
  return {out:0,side:0,height:0,curl:0,tracked:false,weak:valid&&weak}
 return {out:tongueTravel(distance),...tongueAxes(points),tracked:true,assisted}
}

export function measureGLR(xy,variance,roi,inspect=false,track,rgb){
 if(xy.length!==1458||variance.length!==729||!xy.every(Number.isFinite)||
    !variance.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid GLR landmarks')
 const x=i=>xy[2*i],y=i=>xy[2*i+1]
 const distance=(a,b)=>Math.hypot(x(a)-x(b),y(a)-y(b))
 function confidence(indices,width){
  const sigma=Math.sqrt(indices.reduce((s,i)=>s+variance[i],0)/indices.length)
  return ramp(sigma/width,.12,.04)
 }
 // GNM's eight iris landmarks follow the eye joint under identity
 // changes. Their rest centre is 13.27 mm in front of that joint.
 function eye({corners:[a,b],lids,iris}){
  const width=distance(a,b)
  const ring=Array.from({length:8},(_,i)=>iris+i)
  const mean=d=>ring.reduce((s,i)=>s+points[3*i+d],0)/8
  const radius=13.27,cx=mean(0),cy=mean(1)+.08,cz=mean(2)-radius
  // Elevation of each opposing margin relative to the eyeball. Angles
  // are measured before the camera rotation, including in a downward nod.
  const elevation=i=>Math.atan2(points[3*i+1]-cy,points[3*i+2]-cz)
  const {R,scale,tx,ty}=fit.camera
  const vertical=R[1]*R[1]+R[4]*R[4]
  let upper=0,lower=0
  const agreement=[]
  for(const [i,j] of lids){
   upper+=elevation(i)/lids.length
   lower+=elevation(j)/lids.length
   // Closures can be quicker than the face prior permits. Test contact
   // locally with the fitted X and Z held fixed. Require agreement from
   // multiple pairs, never a single obscured or low-resolution margin.
   const dx=points[3*i]-points[3*j],dz=points[3*i+2]-points[3*j+2]
   const u=(x(i)-x(j))/scale-R[0]*dx-R[2]*dz
   const v=(y(j)-y(i))/scale-R[3]*dx-R[5]*dz
   const gap=(R[1]*u+R[4]*v)/vertical
   const sigma=Math.sqrt((variance[i]+variance[j])/vertical)/scale
   const limit=Math.min(.38,.3*sigma+.05)
   agreement.push(ramp(2.2-sigma,0,.4)*ramp(limit-gap,-.38,.02)*ramp(gap,-3.2,-2.7))
  }
  const quality=width>=12&&width<=108?confidence([a,b,...lids.flat()],width):0
  const contact=agreement.sort((a,b)=>b-a)[2]*ramp(quality,.42,.6)
  const open=(1-contact)*Math.max(0,upper-lower)
  // Back-project the observed iris onto its sphere and undo camera
  // rotation. Moving eyelids never serve as the gaze reference.
  const ix=ring.reduce((s,i)=>s+x(i),0)/8,iy=ring.reduce((s,i)=>s+y(i),0)/8
  const u=(ix-tx)/scale-(R[0]*cx+R[1]*cy+R[2]*cz)
  const v=(-iy-ty)/scale-(R[3]*cx+R[4]*cy+R[5]*cz)
  const w=Math.sqrt(Math.max(0,radius*radius-u*u-v*v))
  const ray=d=>R[d]*u+R[d+3]*v+R[d+6]*w
  const gx=ray(0)/radius,gy=ray(1)/radius
  const irisQuality=quality?confidence(ring,width)*ramp(w/radius,.18,.6):0
  const centre=inspect?[cx+ray(0),cy+ray(1),cz+ray(2)]:undefined
  return {quality,irisQuality,open,gx,gy,cx,cy,centre}
 }
 const span=distance(546,175)
 if(span<75||span>320)return null
 const fit=fitHead(xy,variance,span,track,rgb)
 if(!fit)return null
 const {points,plane,yaw,pitch,roll}=fit
 const l=eye(left),r=eye(right)
 const width=distance(602,232)
 if(width<20||width>205)return null
 const mouth=confidence([602,232,226,233,227,234,597,603],width)
 if(Math.max(l.quality,r.quality,mouth)<.1)return null
 // Brow elevation relative to the sockets, independent of blinking.
 const separation=l.cx-r.cx
 if(!(separation>30))return null
 const Y=i=>points[3*i+1]
 const brow=[9,10,42,43,395,396,427,428].reduce((s,i)=>s+Y(i),0)/8
 const lift=brow-(l.cy+r.cy)/2
 // The corners follow ~30.5% of the inner lip separation in GNM's
 // jaw_drop. Remove this component before measuring smile elevation.
 const curve=(Y(602)+Y(232))/2-(.695*Y(226)+.305*Y(233))
 const lipWidth=(points[3*232]-points[3*602])/separation
 const eyeY=(y(175)+y(546))/2
 if(track)track.fit=fit
 return {yaw,pitch,roll,l,r,mouth,width:lipWidth,lift,curve,
  identity:fit.identity,
  plane,points:inspect?points:undefined,
  eyeY:roi?(roi.top+eyeY*roi.size/448)/roi.height:eyeY/448,
  tongue:tongue(fit,variance,span,track?.tongue)}
}
