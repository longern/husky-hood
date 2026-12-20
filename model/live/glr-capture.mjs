import {solveGLR} from './glr-face.mjs'

// Exactly one selected face source. The shared tracking worker supplies a
// box for GLR, or runs MediaPipe, while the pose pipeline stays live.
export function createGlrCapture(root,$,readTracking,msg,emit,reset){
 const mode=$('faceModel'),status=$('faceStatus')
 const show=text=>{if(status.textContent!==text)status.textContent=text}
 let started=false,session,worker,ready,pending,timeout
 let epoch=0,graphs,installed=false,recent,neutral,previous=0
 function release(){
  clearTimeout(timeout)
  session?.abort()
  worker?.terminate()
  session=worker=graphs=null
  pending=ready=false
  recent=neutral=null
  previous=0
  epoch++
  reset()
  delete root.dataset.faceModel
  $('glrInfo').hidden=$('tongueLine').hidden=mode.value!=='glr'
  show(mode.value==='glr'?'开启摄像头后加载':'478 个关键点')
 }
 function failed(error){
  console.warn('Face tracking unavailable',error)
  release()
  const other=mode.value==='glr'?'MediaPipe':'GLR-Small'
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
     ready=true
     root.dataset.faceModel='glr'
     show('WebGPU 已就绪 · 请正对镜头')
     return
    }
    pending=false
    const now=performance.now()
    if(!data.sample||now-data.time>500){
     recent=null
     emit(null)
     show(data.sample?'GLR 延迟过高 · 已丢帧':'请正对镜头')
     return
    }
    recent=data.sample
    const hz=previous?Math.round(1000/(now-previous)):0
    if(!previous)msg('GLR-Small 已启用 · 请睁眼、闭嘴后校准',3200)
    previous=now
    show('729 点 · WebGPU'+(hz?' · '+hz+' fps':'')+(neutral?'':' · 请校准'))
    emit(solveGLR(recent,neutral))
   }
   worker.postMessage({init:true})
  }catch(e){if(!signal.aborted)failed(e)}
 }
 mode.onchange=sync
 release()
 return {
  start(){started=true;sync()},
  stop(){started=false;installed=false;release()},
  get active(){return mode.value==='glr'},
  // Called synchronously just before sending a new video frame.
  request(transfer){
   if(!ready||pending)return {}
   const request={mode:mode.value,epoch}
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
    recent=null
    emit(null)
    show('等待面部入镜')
    return
   }
   pending=true
   if(!previous)show('正在识别第一帧')
   wait(60000)
   try{worker.postMessage({crop,time,roi},[crop])}
   catch(e){crop.close();failed(e)}
  },
  calibrate(){
   if(!recent)return null
   neutral=recent
   return solveGLR(recent,neutral)
  }
 }
}
