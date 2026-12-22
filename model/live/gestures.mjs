// CC0 curves from KayKit's Waving/Cheering and Quaternius' Yes.
// See gesture_tracks.py for the exact sources and sampling procedure.
import {MathUtils} from 'three'
import clips from './gesture-tracks.json' with {type:'json'}

const {lerp,smoothstep}=MathUtils
const fps=15
export function duration(id){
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

export function applyGesture(motion,id,elapsed,fade=1){
 const frames=clips[id],length=duration(id)
 const weight=fade*smoothstep(elapsed,0,.4)*smoothstep(length-elapsed,0,.44)
 if(!weight)return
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
  if(!goal)continue
  for(const key of ['down','forward','bend','plane'])arm[key]=lerp(arm[key],goal[key],weight)
  for(const key of ['rest','wave','turn'])arm[key]*=1-weight
  arm.up=lerp(arm.up,1,weight)
  arm.glove={weight,roll:goal.roll,fan:goal.fan,fold:goal.fold}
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
   // Tabletop is a held pose. Reverse from the current phase on a
   // second tap, or rise before playing a different gesture.
   if(playing==='tabletop'&&id===playing)queued=queued===undefined?null:undefined
   else if(playing)queued=id
   else start(id)
  },
  reset(){if(playing)start(null)},
  apply(motion){
   if(!playing)return
   if(playing==='tabletop'){
    const exiting=queued!==undefined
    time=Math.min(1,time+motion.dt*(exiting?-1/1.22:1/1.38))
    if(exiting&&time<=0){start(queued);return}
    motion.tabletop=time
    return
   }
   time+=motion.dt
   if(queued!==undefined)fade=Math.max(0,fade-motion.dt/.16)
   if(time>=duration(playing)||!fade){start(queued??null);return}
   applyGesture(motion,playing,time,fade)
  }
 }
}
