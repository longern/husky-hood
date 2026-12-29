// CC0 curves from KayKit's Waving/Cheering and Quaternius' Yes.
// See gesture_tracks.py for the exact sources and sampling procedure.
import {MathUtils} from 'three'
import clips from './gesture-tracks.json' with {type:'json'}

const {lerp,smoothstep}=MathUtils
const fps=15
const danceBeats=8,danceBpm=120
export function duration(id){
 if(id==='dance')return danceBeats*60/danceBpm
 // Slow the initial arm raise on the short cheering loop.
 return (clips[id].length-1)/fps*(id==='cheer'?1.36:1.12)
}

// Remap the mannequin's wide shoulder arcs to the fitted elbow solver.
// Drive the wrist independently of the elbow, retaining the clip's timing
// and pelvic stability without transferring the source's limb lengths.
function armTarget(id,curve,side){
 if(id==='wave'){
  if(side==='left')return
  const [elevation,reach,bend,palm]=curve.slice(6)
  return {down:1.16-.33*elevation,forward:1.01+.45*reach,bend:1.91+.16*bend,
   plane:.225-.055*elevation,roll:1.31,fan:.52-.36*(palm-.75),fold:0}
 }
 const i=side==='right'?6:9
 const [elevation,reach,bend]=curve.slice(i)
 return {down:.32-1.86*elevation,forward:1.14+.13*reach,bend:1.76+.09*bend,
  plane:.52+1.85*Math.max(0,elevation),roll:.06,fan:.20,fold:1}
}

function blendArm(arm,goal,weight){
 for(const key of ['down','forward','bend','plane'])arm[key]=lerp(arm[key],goal[key],weight)
 for(const key of ['rest','wave'])arm[key]*=1-weight
 arm.turn=lerp(arm.turn,goal.turn??0,weight)
 arm.up=lerp(arm.up,goal.up??1,weight)
 arm.glove={weight,roll:goal.roll,fan:goal.fan,fold:goal.fold}
}

// Original eight-count. Only the beat clock wraps, so the arms never
// drop back to the underlying pose between two repetitions.
function pawDance(motion,t,weight,preview){
 motion.dance=weight
 const {sin,cos,PI}=Math
 const q=t*PI,bounce=-cos(2*q),sway=sin(q/2-.42),groove=sin(q/2-.43)
 const pulse=(at,width)=>1-smoothstep(Math.abs(t-at),0,width)
 const lift=pulse(4.95,.92)+pulse(6.92,.90)
 const left=pulse(.97,.93)+pulse(5.98,.87),right=pulse(2.97,.93)
 const mix=(from,to)=>lerp(from,to,weight)
 const {joints,head}=motion
 if(preview){
  head.pitch=mix(head.pitch,.055*cos(2*q-.6)-.03)
  head.yaw=mix(head.yaw,.151*sway)
  head.roll=mix(head.roll,.127*sin(q/2-.85))
  motion.follow=mix(motion.follow,.1)
  const blink=pulse(3.87,.17)
  const face={happy:.47,aa:.07+.06*cos(2*q-.6)+.29*lift,blinkLeft:blink,blinkRight:blink}
  for(const key in head.expressions)head.expressions[key]=mix(head.expressions[key],face[key]??0)
 }
 motion.lean=mix(motion.lean,-.185*sway)
 motion.sp=mix(motion.sp,.058+.043*cos(2*q-.8))
 // Counter-rotate the waist to keep the feet facing forward.
 const yaw=.24*cos(q/2-.65)
 motion.sy=mix(motion.sy,yaw)
 joints.waist=mix(joints.waist,-yaw)
 joints.tilt=[.025,.018*sway].map((v,i)=>mix(joints.tilt[i],v))
 joints.shoulders=[.05*groove,0,-.05*groove,0].map((v,i)=>mix(joints.shoulders[i],v))
 for(const offsets of [joints.spine,joints.chest])offsets?.forEach((v,i)=>offsets[i]=mix(v,0))
 const knee=.326-.197*bounce
 for(const leg of motion.legs){
  leg.hip=mix(leg.hip,.51*knee)
  leg.knee=mix(leg.knee,knee)
  leg.ankle=mix(leg.ankle,-.49*knee)
  leg.open=mix(leg.open,0)
 }
 for(const arm of motion.arms){
  const show=arm.s===1?left:right,idle=arm.s===1?right:left,call=arm.s*groove
  blendArm(arm,{
   down:.994-.33*show-.15*call+.07*idle-.51*lift+.06*bounce,
   forward:.35+.18*show+.06*idle+.08*call+.14*lift,
   bend:1.76+.28*show-.24*idle+.17*sin(2*q-.23)+.17*lift,
   plane:.56+.56*show-.27*idle+.25*call+.08*bounce+.50*lift,
   turn:.02,up:.9,roll:.52+.5*show+.48*lift,fold:1,
   fan:.05+.24*show+.1*lift+.12*sin(2*q-.47)
  },weight)
 }
}

export function applyGesture(motion,id,elapsed,fade=1,preview=false){
 const frames=clips[id],length=duration(id)
 const loop=id==='dance'
 const weight=fade*smoothstep(elapsed,0,.4)*(loop?1:smoothstep(length-elapsed,0,.44))
 if(!weight)return
 if(loop)return pawDance(motion,elapsed%length/length*danceBeats,weight,preview)
 const pos=(frames.length-1)*elapsed/length
 const i=Math.floor(pos)
 const curve=frames[i].map((value,j)=>lerp(value,frames[i+1][j],pos-i)*.001)
 const {head}=motion
 // Camera mouth, gaze, eyelids and tongue continue without interruption.
 if(id==='nod'){
  head.pitch=lerp(head.pitch,.32*head.pitch-.91*curve[0],weight)
  motion.follow*=1-weight
  return
 }
 const [yaw,pitch,lean,hy,hp,hr]=curve
 motion.lean=lerp(motion.lean,.32*lean,weight)
 motion.sy=lerp(motion.sy,.38*yaw,weight)
 motion.sp=lerp(motion.sp,.3*pitch,weight)
 head.roll+=.47*hr*weight
 head.yaw+=.32*hy*weight
 head.pitch+=.42*hp*weight
 for(const arm of motion.arms){
  const goal=armTarget(id,curve,arm.side)
  if(goal)blendArm(arm,goal,weight)
 }
}

// Advance on presented poses, so a blocked preview can't skip a whole
// action. Replacing an action releases the old joints before the new cue.
export function gesturePlayer(onChange){
 let playing,queued,time=0,fade=1
 function start(id){
  playing=id
  queued=undefined
  time=0
  fade=1
  onChange(id)
 }
 return {
  play(id){
   // Sustained actions are selections. Re-selecting one cancels a
   // pending switch without restarting the dance or rising to stand.
   if((playing==='tabletop'||playing==='dance')&&id===playing)queued=undefined
   else if(playing)queued=id
   else start(id)
  },
  reset(){if(playing)start(null)},
  apply(motion,preview=false){
   if(!playing)return
   if(playing==='tabletop'){
    const exiting=queued!==undefined
    time=Math.min(1,time+motion.dt*(exiting?-1/1.22:1/1.38))
    if(exiting&&time<=0){start(queued);return}
    motion.tabletop=time
    return
   }
   time+=motion.dt
   const dance=playing==='dance'
   if(queued!==undefined)fade=Math.max(0,fade-motion.dt/(dance ? .32 : .16))
   else if(fade<1)fade=Math.min(1,fade+motion.dt/.32)
   if(!fade||(!dance&&time>=duration(playing))){start(queued??null);return}
   applyGesture(motion,playing,time,fade,preview)
  }
 }
}
