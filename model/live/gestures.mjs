import catalog from '../../docs/motions/catalog.json' with {type:'json'}
import {readMotionAsset} from './remote-assets.mjs'

// The stage owns parsed clips. The UI sends bytes once, then just times and
// blend weights. A stale download may warm the cache but cannot start a cue.
export function motionLibrary(view,signal){
 const loaded=new Set(),pending=new Map()
 let local=0
 async function load(id,file){
  if(file)id='local-'+(++local)
  const target=view.rig
  if(pending.get(id)?.target===target)return pending.get(id).task
  const task=(async()=>{
   const data=file?await file.arrayBuffer():loaded.has(id)?null:
    await readMotionAsset(view.ui.assets['clip_'+id],signal)
   signal.throwIfAborted()
   const info=await view.install({id,data})
   if(!file)loaded.add(id)
   if(info.frame&&target===view.rig)target.tabletopFrame=info.frame
   return {id,...catalog[id],play:catalog[id]?.play??'once',duration:info.duration}
  })()
  pending.set(id,{target,task})
  try{return await task}finally{if(pending.get(id)?.task===task)pending.delete(id)}
 }
 return load
}

export function gesturePlayer(onChange,load,onError){
 let playing,queued,time=0,fade=1,request=0,lastSample
 let base,requested,prior,baseTime=0,blend=0,quiet=0
 function start(clip){
  playing=clip
  queued=undefined
  time=0
  lastSample=undefined
  fade=1
  onChange(clip?.id??null)
 }
 async function play(id,file){
  const token=++request
  if(!file&&playing?.id===id&&playing.play!=='once'){
   queued=undefined
   return
  }
  try{
   const next=id||file?await load(id,file):null
   if(request!==token)return
   if(playing)queued=next
   else if(next)start(next)
  }catch(error){
   if(request===token)onError(error)
  }
 }
 async function select(id){
  if(requested===id)return
  requested=id
  try{
   const clip=await load(id)
   if(requested!==id)return
   prior=base&&{id:base.id,time:baseTime,weight:blend,quiet}
   base=clip
   baseTime=blend=0
  }catch(error){
   if(requested===id){requested=undefined;onError(error)}
  }
 }
 function apply(motion,baseId,close=false){
  const {dt}=motion
  motion.live=!baseId
  if(baseId&&base){
   blend=Math.min(1,blend+dt/.22)
   baseTime=(baseTime+dt)%(base.duration||1)
   quiet+=(Number(close||!!playing)-quiet)*(1-Math.exp(-dt/.10))
   if(prior&&blend<1)motion.priorClip={...prior,weight:prior.weight*(1-blend)}
   else prior=undefined
   motion.baseClip={id:base.id,time:baseTime,weight:blend,quiet}
  }else{blend=0;prior=undefined}
  if(!playing)return
  const {id,duration,play:mode,reverseSeconds=duration,floor,framing}=playing
  const exiting=queued!==undefined
  if(mode==='hold'){
   time=Math.min(duration,time+dt*(exiting?-duration/reverseSeconds:1))
   if(exiting&&time<=0){start(queued);return}
   if(floor==='palms')motion.tabletop=time/duration
   motion.action={id,time,weight:1}
   return
  }
  const loop=mode==='loop'
  // The physics step is capped at 90 ms. Do not slow a dance down when
  // the GPU drops frames, but ignore long pauses in a background tab.
  const elapsed=(motion.now-lastSample)/1000
  lastSample=motion.now
  time+=loop&&elapsed>0&&elapsed<1?elapsed:dt
  fade=exiting?Math.max(0,fade-dt/(loop?.32:.16)):Math.min(1,fade+dt/.32)
  if(!fade||(!loop&&time>=duration)){start(queued??null);return}
  const smooth=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  // The authored one-shots already ease out of and back into the
  // resting pose. A live body or an arbitrary file needs a crossfade.
  const attack=Math.min(.4,duration*.25),release=Math.min(.44,duration*.25)
  const envelope=smooth(time/attack)*(loop?1:smooth((duration-time)/release))
  const weight=fade*(playing.restEnds&&!motion.live?1:envelope)
  if(framing==='wide')motion.wide=weight
  if(framing==='full'){
   motion.fullBody=weight
   motion.span=playing.span??1
  }
  motion.action={id,time:loop?time%duration:time,weight}
 }
 return {play,select,apply,reset(){request++;if(playing)start(null)}}
}
