// Indices are positions in Google's GLR v4 dense_663_with_tongue array,
// not GNM mesh vertex numbers. Camera pixels are unmirrored. The subject's
// left eye is on image right. Use the lid contours and the eight iris points.
const left={corners:[186,175],lids:[[183,180],[170,179],[171,178],[172,177]],iris:291}
const right={corners:[546,557],lids:[[554,551],[541,550],[542,549],[543,548]],iris:647}
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))

export function measureGLR(xy,variance){
 if(xy.length!==1458||variance.length!==729||!xy.every(Number.isFinite)||
    !variance.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid GLR landmarks')
 const x=i=>xy[2*i], y=i=>xy[2*i+1]
 const distance=(a,b)=>Math.hypot(x(a)-x(b),y(a)-y(b))
 // Project separations onto a local normal, so tilting the head does not
 // turn a horizontal movement into a blink or mouth opening.
 function axis(a,b){
  const width=distance(a,b), dx=(x(b)-x(a))/width, dy=(y(b)-y(a))/width
  const gap=(i,j)=>((y(j)-y(i))*dx-(x(j)-x(i))*dy)/width
  return {width,dx,dy,gap}
 }
 function confidence(indices,width){
  const sigma=Math.sqrt(indices.reduce((s,i)=>s+variance[i],0)/indices.length)
  return clamp((.10-sigma/width)/.07)
 }
 function eye({corners:[a,b],lids,iris}){
  const {width,dx,dy,gap}=axis(a,b)
  if(width<12||width>108)return {quality:0,open:0,gx:0,gy:0}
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
 if(span<85||span>310)return null
 const l=eye(left),r=eye(right)
 const {width,gap}=axis(602,232)
 if(width<20||width>205)return null
 const aperture=(2*gap(226,233)+gap(227,234)+gap(597,603))/4
 const mouth=confidence([602,232,226,233,227,234,597,603],width)
 if(Math.max(l.quality,r.quality,mouth)<.1)return null
 return {l,r,mouth,aperture:clamp(aperture,0,1),width:width/span}
}

// Keep pose, unobserved expressions and occluded regions on MediaPipe.
// A neutral calibration is local to the current GLR session. Only blend
// changes relative to that neutral into the existing expression scale.
export function refineFace(face,dense,neutral,base,weight){
 if(!dense||weight<=0)return face
 const out={...face}
 let gaze=0,x=0,y=0
 for(const key of ['l','r']){
  const eye=dense[key],rest=neutral?.[key]
  if(!eye.quality)continue
  const opened=rest?.quality>.4?clamp(rest.open,.10,.42):.22
  const closure=clamp((.86-eye.open/opened)/.73)
  const blink=(base[key]??.085)+.91*closure
  // A late, open-eye observation must not suppress a fast blink.
  const amount=blink<face[key] ? .23 : .68
  out[key]=clamp(face[key]+(blink-face[key])*weight*eye.quality*amount)
  if(rest?.irisQuality>.35&&eye.irisQuality>.35){
   const q=eye.quality*eye.irisQuality*clamp(1-1.6*out[key])
   gaze+=q
   x+=q*(eye.gx-rest.gx)
   y+=q*(eye.gy-rest.gy)
  }
 }
 if(gaze>.1){
  const strength=.45*weight*clamp(gaze)
  out.gx=face.gx+strength*(clamp((base.gx??0)-6.2*x/gaze,-1,1)-face.gx)
  out.gy=face.gy+strength*(clamp((base.gy??0)-10*y/gaze,-1,1)-face.gy)
 }
 const q=weight*dense.mouth
 const restGap=neutral?.mouth>.4?neutral.aperture:.014
 const jaw=clamp((base.jaw??.018)+(dense.aperture-restGap)*1.78)
 out.jaw=face.jaw+q*.62*(jaw-face.jaw)
 if(neutral?.mouth>.4&&Math.abs(face.yaw-(base.yaw??0))<.32){
  const width=dense.width/neutral.width-1
  const stretch=clamp((base.stretch??0)+width*3.5)
  const round=clamp((base.round??0)-width*3.2)
  out.stretch=face.stretch+q*.48*(stretch-face.stretch)
  out.round=face.round+q*.38*(round-face.round)
 }
 return out
}
