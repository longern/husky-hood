const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const signed=v=>clamp(v,-1,1)
export const hasIrisReference=eye=>eye?.irisQuality>.35&&Number.isFinite(eye.gx)&&Number.isFinite(eye.gy)

// Map one GLR sample to the same unit ranges as the VRM driver. Calibration
// changes reference distances, not the underlying pose or its coordinate axes.
export function solveGLR(sample,neutral,eyeRest){
 if(!sample)return null
 const {yaw,pitch,roll,eyeY,mouth,tongue}=sample
 const xr=sample!==neutral&&sample.xr
 const out={yaw,pitch,roll,eyeY,lidClosure:true}
 let gx=0,gy=0,weight=0
 for(const key of ['l','r']){
  const eye=sample[key],rest=neutral?.[key]
  // A full GNM blink retains a small angular gap under regularization.
  // Leave a quiet band at rest. The partial range stays nearly linear.
  const opened=rest?.quality>.4 ? clamp(rest.open,.14,.95) : (eyeRest?.[key]??.23)
  const closed=Math.min(.11,.18*opened)
  const fraction=clamp((opened-eye.open)/(opened-closed))
  const closure=clamp((fraction-.08)/.84)*clamp((eye.quality-.15)/.50)
  let blink=closure
  if(xr){
   // Close the remaining gap at measured contact. A squint raises
   // the lower lid, which contributes much less than an upper blink.
   const start=neutral?0:(eyeRest?.xr?.[key]??0)
   const squint=key==='l'?xr.squintL:xr.squintR
   // A smooth noise floor avoids a persistent squint on open eyes.
   const amount=clamp((xr[key]-start+.15*squint)/Math.max(.4,.85-start))
   const semantic=amount*clamp(amount/.14)
   const reliable=clamp((eye.quality-.15)/.50)
   const contact=clamp(1-eye.open/.04)
   blink=contact*closure+(1-contact)*(.85*semantic*reliable+.15*closure)
  }
  out[key]=blink
  // Never mix a raw direction with a calibrated displacement. An eye
  // obscured at calibration can still blink, but cannot set gaze zero.
  if(neutral&&!hasIrisReference(rest))continue
  const q=eye.quality*eye.irisQuality*clamp(1-1.6*blink)
  gx+=q*(eye.gx-(rest?.gx??0))
  gy+=q*(eye.gy-(rest?.gy??0))
  weight+=q
 }
 out.gx=signed(-2.8*gx/Math.max(.25,weight))
 out.gy=signed(3.4*gy/Math.max(.25,weight))
 const width=sample.width/(neutral?.width??.724)-1
 const curve=sample.curve-(neutral?.curve??-1.96)
 const lift=sample.lift-(neutral?.lift??15.76)
 const front=clamp((1.25-Math.abs(yaw))/.5)
 // Fit the opposing lip edges in head space, so a smile changing
 // mouth width or a nod alone does not drive a larger opening.
 const opening=s=>s.plane.valid?s.plane.gap:0
 const gap=opening(sample)-(neutral?opening(neutral):1)
 out.jaw=.018+mouth*clamp(gap/34)
 out.round=mouth*front*clamp(-width*3.2)
 out.stretch=mouth*front*clamp(width*3.5)
 out.wide=mouth*front*clamp(curve/9+.85*width)
 // A single frame without calibration cannot distinguish naturally
 // high or low brows from deliberate movement.
 const dead=neutral ? .55 : 2.5
 out.brow=clamp((lift-dead)/3.5)
 out.angry=.15+.85*clamp((-lift-dead)/4.2)
 out.tongueOut=mouth>.2?tongue.out:0
 out.tongueSide=out.tongueOut?tongue.side:0
 out.tongueHeight=out.tongueOut?tongue.height:0
 out.tongueCurl=out.tongueOut?tongue.curl:0
 if(xr){
  const mix=(a,b,t)=>a+(b-a)*t
  // At GNM v4 landmarks 226/233 the upper-lip raiser alone opens
  // a 9.8 mm gap vs 28.45 mm for jaw drop. The VRM has no separate
  // upper-lip control. Remove its contribution before mixing the two
  // estimates so showing teeth does not open the entire muzzle.
  const raised=9.8*xr.upperLip
  const opening=clamp((gap-raised)/29)
  const jaw=clamp((xr.jaw-xr.close)/.9)
  const drop=clamp((xr.jaw-xr.close+.12*xr.smile-raised/29)/.9)
  // The jaw and lip closure columns can cancel during a pucker.
  // Prefer the measured gap when that cancellation dominates.
  const cancellation=clamp(xr.close/Math.max(.01,xr.jaw))
  out.jaw=.018+mouth*mix(opening,Math.min(drop,opening*1.25),.65*(1-cancellation))
  const trust=neutral ? .8 : .45
  // Relative corner span at 232/602 changes by -13% for jaw drop,
  // +18% for stretch and +36% for a smile. Account for the other
  // two motions before using width as evidence of a smile or pucker.
  const spread=width+.13*jaw
  const smile=Math.min(xr.smile,clamp((spread-.18*xr.stretch)/.36))*(1-.4*xr.upperLip)
  out.wide=mix(out.wide,front*mouth*smile,trust)
  out.stretch=mix(out.stretch,front*mouth*xr.stretch,trust)
  // Apply the jaw correction to both paths. The tongue can hide
  // the inner lip, reducing confidence in the fitted funnel.
  const purse=Math.min(Math.max(xr.pucker,xr.funnel),clamp(-3.5*spread))
  const round=purse*(1-.5*xr.close)*(1-out.tongueOut)
  out.round=front*mouth*mix(clamp(-3.2*spread),round,trust)
  out.brow=mix(out.brow,xr.brow,trust)
  out.angry=mix(out.angry,.15+.85*xr.angry,trust)
  if(out.tongueOut){
   // Preserve the lip crossing and the visibility gate. Use the
   // independent tongue modes only on the protruding side of the plane.
   const weight=clamp((out.tongueOut-1/3)*1.5)
   out.tongueOut=mix(out.tongueOut,Math.max(1/3,xr.tongue),.35*weight)
   out.tongueSide=mix(out.tongueSide,signed(xr.side*1.4),.45*weight)
   out.tongueHeight=mix(out.tongueHeight,signed(xr.height*2),.4*weight)
  }
 }
 return out
}
