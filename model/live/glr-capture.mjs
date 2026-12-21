import {hasIrisReference,solveGLR} from './glr-solve.mjs'
import {createFitView} from './gnm-view.mjs'

// Exactly one selected face source. The shared tracking worker supplies a
// box for GLR, or runs MediaPipe, while the pose pipeline stays live.
export function createGlrCapture(root,$,readTracking,msg,emit,reset){
 const inspector=createFitView($)
 const mode=$('faceModel'),status=$('faceStatus'),half=$('half'),halfRow=$('halfRow')
 const usesGlr=()=>mode.value==='glr'||mode.value==='gnm'
 const show=text=>{if(status.textContent!==text)status.textContent=text}
 // Bootstrap only the two open-lid references, independently of the
 // explicit pose/gaze calibration. One bad frame must not define rest.
 let lastSample,faceHz=0,eyeRest,precision='FP32'
 const openings=[]
 function learnEyes({l,r,yaw,pitch,xr},interval){
  if(eyeRest||neutral)return
  if(interval>420)openings.length=0
  if(Math.abs(yaw)>.45||Math.abs(pitch)>.4||Math.min(l.quality,r.quality)<.65||
     Math.min(l.open,r.open)<.16)return
  openings.push({l:l.open,r:r.open,xr})
  if(openings.length<8)return
  const pair={}
  for(const k of ['l','r']){
   const a=openings.map(item=>item[k]).sort((x,y)=>x-y)
   if(a[6]-a[1]>.22*a[4]){openings.shift();return}
   pair[k]=Math.min(.85,(a[3]+a[4])/2)
  }
  if(xr)pair.xr=Object.fromEntries(['l','r'].map(k=>[k,openings.map(item=>item.xr[k]).sort((a,b)=>a-b)[3]]))
  eyeRest=pair
  openings.length=0
 }
 let started=false,session,worker,ready,pending,timeout
 let epoch=0,graphs,installed=false,recent,neutral,previous=0
 function clearFace(){
  recent=neutral=null
  previous=0
  epoch++
  lastSample=eyeRest=null
  faceHz=0
  openings.length=0
  reset()
 }
 function release(){
  clearTimeout(timeout)
  session?.abort()
  worker?.terminate()
  session=worker=graphs=null
  pending=ready=false
  clearFace()
  if(halfRow)halfRow.hidden=true
  inspector?.reset(usesGlr())
  delete root.dataset.faceModel
  $('glrInfo').hidden=$('tongueLine').hidden=!usesGlr()
  show(usesGlr()?'开启摄像头后加载':'478 个关键点')
 }
 function failed(error){
  if(usesGlr()&&half?.checked){
   half.checked=false
   msg('半精度不可用，正在恢复 GLR 全精度',3200)
   return sync()
  }
  console.warn('Face tracking unavailable',error)
  release()
  const other=usesGlr()?'MediaPipe':'GLR-Small'
  show('加载或推理失败 · 可切换到 '+other)
  msg('面部追踪不可用，请检查网络与 WebGPU 支持',3200)
 }
 function wait(ms){
  clearTimeout(timeout)
  timeout=setTimeout(()=>failed(Error('GLR timeout')),ms)
 }
 async function sync(){
  release()
  if(!started)return
  session=new AbortController()
  const {signal}=session
  try{
   if(mode.value==='mediapipe'){
    if(!installed){
     show('正在加载 MediaPipe')
     const files=await readTracking(signal,'face')
     if(signal.aborted)return
     graphs=files
    }
    root.dataset.faceModel='mediapipe'
    ready=true
    show('478 个关键点')
    return
   }
   show('正在加载 GLR-Small')
   wait(190000)
   const {glr}=await readTracking(signal,'glr')
   if(signal.aborted)return
   const url=URL.createObjectURL(new Blob([glr],{type:'text/javascript'}))
   signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
   worker=new Worker(url,{name:'GLR-Small'})
   worker.onerror=e=>{if(!signal.aborted)failed(e.message)}
   worker.onmessage=({data})=>{
    if(signal.aborted)return
    if(data.error){failed(data.error);return}
    if(data.status){wait(190000);show(data.status);return}
    clearTimeout(timeout)
    if(data.ready){
     precision=data.precision==='fp16'?'FP16':'FP32'
     if(half)half.checked=precision==='FP16'
     if(halfRow)halfRow.hidden=!data.supportsHalf
     inspector?.ready(data.surface)
     ready=true
     root.dataset.faceModel=mode.value
     show('WebGPU 已就绪 · 请正对镜头')
     return
    }
    pending=false
    if(data.epoch!==undefined&&data.epoch!==epoch)return
    const now=performance.now()
    if(!data.sample||now-data.time>500){
     if(data.sample)worker.postMessage({clear:true})
     lastSample=recent=null
     inspector?.update(null)
     emit(null)
     show(data.sample?'GLR 延迟过高 · 已丢帧':'请正对镜头')
     return
    }
    recent=data.sample
    const interval=now-previous
    const prev=interval<420?lastSample:null
    faceHz=previous&&interval>0&&interval<1000
     ? (faceHz ? .72*faceHz+.28*1000/interval : 1000/interval) : 0
    const hz=Math.round(faceHz)
    if(!previous)msg('GLR-Small 已启用 · 请睁眼、闭嘴后校准',3200)
    previous=now
    show('729 点 · '+precision+(hz?' · '+hz+' fps':'')+(neutral?'':' · 请校准'))
    learnEyes(recent,interval)
    const f=solveGLR(recent,neutral,eyeRest)
    // Reject isolated wink and protrusion spikes before the animation
    // driver can latch a full blink or open the jaw to clear the teeth.
    const stable={...f}
    if(!prev?.tongueOut)stable.tongueOut=0
    for(const k of ['l','r']){
     if(f[k]>.55&&f[k==='l'?'r':'l']<.35&&!(prev?.[k]>.35))stable[k]=0
    }
    lastSample=f
    inspector?.update(recent,stable)
    emit(stable)
   }
   worker.postMessage({init:true,gnm:mode.value==='gnm',half:!!half?.checked})
  }catch(e){if(!signal.aborted)failed(e)}
 }
 mode.onchange=()=>{
  if(!worker||!ready||!usesGlr())return sync()
  // Keep the compiled network and camera. Drain any outstanding crop,
  // but never feed its result into the new solver or its calibration.
  clearFace()
  inspector?.update(null)
  worker.postMessage({solver:mode.value})
  root.dataset.faceModel=mode.value
  show('请正对镜头 · 重新校准')
 }
 if(half)half.onchange=sync
 release()
 return {
  start(){started=true;sync()},
  stop(){started=false;installed=false;release()},
  get active(){return usesGlr()},
  get available(){return ready&&!pending},
  // Called synchronously just before sending a new video frame.
  request(transfer){
   if(!ready||pending)return {}
   const request={mode:usesGlr()?'glr':mode.value,epoch}
   if(graphs){
    request.graphs=graphs
    transfer.push(graphs.facemesh,graphs.blend)
    installed=true
    graphs=null
   }
   return request
  },
  sample(data){
   if(data.epoch!==epoch||!ready){data.crop?.close();return}
   if(data.mode==='mediapipe'){emit(data.f);return}
   if(!('crop' in data))return
   const {crop,time,roi}=data
   if(!crop){
    if(recent)worker.postMessage({clear:true})
    lastSample=recent=null
    inspector?.update(null)
    emit(null)
    show('等待面部入镜')
    return
   }
   pending=true
   if(!previous)show('正在识别第一帧')
   wait(60000)
   try{worker.postMessage({crop,time,roi,epoch,inspect:!!inspector?.active},[crop])}
   catch(e){crop.close();failed(e)}
  },
  calibrate(){
   if(!recent||Math.min(recent.l.quality,recent.r.quality)<=.4||
      Math.min(recent.l.open,recent.r.open)<.14)return null
   if(!hasIrisReference(recent.l)&&!hasIrisReference(recent.r))return null
   if(recent.identity){
    if(recent.xr)epoch++
    worker.postMessage({calibrate:recent.identity,reference:recent.xr?.rest})
   }
   neutral=recent
   lastSample=null
   return solveGLR(recent,neutral)
  }
 }
}
