import {headPose} from './glr-pose.mjs'

// Indices are positions in Google's GLR v4 dense_663_with_tongue array,
// not GNM mesh vertex numbers. Input pixels are unmirrored.
const left={corners:[186,175],lids:[[183,180],[170,179],[171,178],[172,177]],iris:291}
const right={corners:[546,557],lids:[[554,551],[541,550],[542,549],[543,548]],iris:647}
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo))
const signed=v=>clamp(v,-1,1)

// Tongue points are interleaved with face points: 357..394 and 701..728.
// Hidden tongues are *also* predicted. Measure the central tip relative to
// the inner lower lip in the mouth's frame, never use jaw opening alone.
function tongue(x,y,variance,axis,aperture,rgb){
 const {dx,dy,width,gap}=axis
 const rim=[382,384,394,724,722],tip=[384,394,724]
 const avg=(ids,fn)=>ids.reduce((sum,i)=>sum+fn(i),0)/ids.length
 const sigma=Math.sqrt(avg(rim,i=>variance[i]))/width
 const beyond=avg(tip,i=>gap(233,i))
 const length=avg(rim,i=>gap(372,i))
 const spread=avg(tip,i=>Math.abs(gap(233,i)-beyond))
 const quality=ramp(sigma,.26,.10)*ramp(spread,.14,.035)
 const off={out:0,side:0}
 if(!quality||aperture<.065||length<.07)return off
 const u=avg(tip,x),v=avg(tip,y)
 const offset=((u-x(226))*dx+(v-y(226))*dy)/width
 if(Math.abs(offset)>.58)return off
 // A protruding tongue can occlude the lower lip. Confirm ambiguous
 // tips by checking the continuity of the central patch across that lip.
 // Compare brightness and chroma against this frame's cheeks, so a dark
 // mouth cavity or white incisors don't look like a visible tongue.
 let patch=0
 if(rgb&&beyond<.17){
  const pixel=(a,b)=>{
   const i=(Math.round(b)*448+Math.round(a))*3
   if(a<0||a>447||b<0||b>447)return [0,0]
   const r=rgb[i],g=rgb[i+1],b1=rgb[i+2]
   return [r,(r+b1-2*g)/(r+g+b1+30)]
  }
  const mean=points=>[0,1].map(k=>avg(points,p=>p[k]))
  const skin=mean([54,439,73,457].map(i=>pixel(x(i),y(i))))
  const bands=[.62,.8,1,1.16].map(t=>mean([-.09,-.045,0,.045,.09].map(s=>{
   const a=x(226)+t*(x(233)-x(226)),b=y(226)+t*(y(233)-y(226))
   return pixel(a+s*width*dx,b+s*width*dy)
  })))
  const low=Math.min(...bands.map(p=>p[0])),high=Math.max(...bands.map(p=>p[0]))
  const pink=avg(bands,b=>b[1])-skin[1]
  const continuity=ramp(low/Math.max(high,1),.48,.78)*ramp(low/Math.max(60,skin[0]),.36,.68)
  patch=continuity*ramp(pink,.025,.092)*ramp(beyond,-.21,-.07)*ramp(length,.20,.38)
 }
 const visible=Math.max(ramp(beyond,.035,.155),patch)
 const out=visible*quality*ramp(aperture,.065,.21)*ramp(length,.07,.26)
 return {out,side:signed((offset-Math.sign(offset)*Math.min(.04,Math.abs(offset)))*3.25)}
}

export function measureGLR(xy,variance,roi,rgb){
 if(xy.length!==1458||variance.length!==729||!xy.every(Number.isFinite)||
    !variance.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid GLR landmarks')
 const x=i=>xy[2*i],y=i=>xy[2*i+1]
 const distance=(a,b)=>Math.hypot(x(a)-x(b),y(a)-y(b))
 function axis(a,b){
  const width=distance(a,b),dx=(x(b)-x(a))/width,dy=(y(b)-y(a))/width
  const gap=(i,j)=>((y(j)-y(i))*dx-(x(j)-x(i))*dy)/width
  return {width,dx,dy,gap}
 }
 function confidence(indices,width){
  const sigma=Math.sqrt(indices.reduce((s,i)=>s+variance[i],0)/indices.length)
  return ramp(sigma/width,.12,.04)
 }
 function eye({corners:[a,b],lids,iris}){
  const {width,dx,dy,gap}=axis(a,b)
  if(width<12||width>108)return {quality:0,open:0,gx:0,gy:0,irisQuality:0}
  let open=0,cx=0,cy=0,ix=0,iy=0
  for(const [i,j] of lids){
   open+=gap(i,j)/lids.length
   cx+=(x(i)+x(j))/(2*lids.length)
   cy+=(y(i)+y(j))/(2*lids.length)
  }
  for(let i=iris;i<iris+8;i++){ix+=x(i)/8;iy+=y(i)/8}
  const quality=confidence([a,b,...lids.flat()],width)
  const irisQuality=confidence([iris,iris+2,iris+4,iris+6],width)
  return {quality,irisQuality,open:clamp(open,0,.5),
   gx:((ix-cx)*dx+(iy-cy)*dy)/width,gy:((iy-cy)*dx-(ix-cx)*dy)/width}
 }
 const span=distance(546,175)
 if(span<75||span>320)return null
 const pose=headPose(x,y,variance,span)
 if(!pose)return null
 const l=eye(left),r=eye(right)
 const lips=axis(602,232),{width,gap}=lips
 if(width<20||width>205)return null
 const aperture=clamp((2*gap(226,233)+gap(227,234)+gap(597,603))/4,0,1.5)
 const mouth=confidence([602,232,226,233,227,234,597,603],width)
 if(Math.max(l.quality,r.quality,mouth)<.1)return null
 const brow=axis(546,175)
 const lift=(brow.gap(43,170)+brow.gap(428,541))/2
 const curve=(gap(602,226)+gap(232,226)+gap(602,233)+gap(232,233))/4
 const eyeY=(y(175)+y(546))/2
 return {...pose,l,r,mouth,aperture,width:width/span,lift,curve,
  eyeY:roi?(roi.top+eyeY*roi.size/448)/roi.height:eyeY/448,
  tongue:tongue(x,y,variance,lips,aperture,rgb)}
}

// Map one GLR sample to the same unit ranges as the VRM driver. Calibration
// changes reference distances, not the underlying pose or its coordinate axes.
export function solveGLR(sample,neutral){
 if(!sample)return null
 const {yaw,pitch,roll,eyeY,mouth,aperture,tongue}=sample
 const out={yaw,pitch,roll,eyeY}
 let gx=0,gy=0,weight=0
 for(const key of ['l','r']){
  const eye=sample[key],rest=neutral?.[key]
  const opened=rest?.quality>.4?clamp(rest.open,.09,.45):.20
  const closure=clamp((.88-eye.open/opened)/.74)*eye.quality
  out[key]=.085+.90*closure
  const q=eye.quality*eye.irisQuality*clamp(1-1.6*closure)
  const calibrated=rest?.irisQuality>.35
  gx+=q*(eye.gx-(calibrated?rest.gx:0))
  gy+=q*(eye.gy-(calibrated?rest.gy:0))
  weight+=q
 }
 out.gx=signed(-6.2*gx/Math.max(.25,weight))
 out.gy=signed(-10*gy/Math.max(.25,weight))
 const width=sample.width/(neutral?.width??.56)-1
 const curve=sample.curve-(neutral?.curve??.015)
 const lift=sample.lift-(neutral?.lift??.085)
 const front=ramp(Math.abs(yaw),1,.38)
 const gap=aperture-(neutral?.aperture??.014)
 out.jaw=.018+mouth*clamp(gap*1.78)
 out.round=mouth*front*clamp(-width*3.2)
 out.stretch=mouth*front*clamp(width*3.5)
 out.wide=mouth*front*clamp(4.3*curve+.85*width)
 out.brow=clamp(12*lift)
 out.angry=.15+.85*clamp(-18*lift)
 out.tongueOut=ramp(mouth,.20,.6)*front*ramp(tongue.out,.08,.57)
 out.tongueSide=tongue.side
 return out
}
