const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const signed=v=>clamp(v,-1,1)

// Map one GLR sample to the same unit ranges as the VRM driver. Calibration
// changes reference distances, not the underlying pose or its coordinate axes.
export function solveGLR(sample,neutral,eyeRest){
 if(!sample)return null
 const {yaw,pitch,roll,eyeY,mouth,tongue}=sample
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
  out[key]=closure
  const q=eye.quality*eye.irisQuality*clamp(1-1.6*closure)
  const calibrated=rest?.irisQuality>.35
  gx+=q*(eye.gx-(calibrated?rest.gx:0))
  gy+=q*(eye.gy-(calibrated?rest.gy:0))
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
 return out
}
