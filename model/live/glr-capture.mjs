import {refineFace} from './glr-face.mjs'

// One frame in flight, independent of the body worker. A slow result must
// never re-open a mouth or repeat a blink after the camera has moved on.
export function createGlrCapture(root,$,readTracking,msg){
 const mode=$('faceModel'),status=$('faceStatus')
 const show=text=>{if(status.textContent!==text)status.textContent=text}
 // The timestamp belongs to the original camera frame, including time
 // already spent on the base tracker. Fade to MediaPipe before expiry.
 const expiry=260,fade=150
 let started=false,session,worker,ready,pending,timeout
 let recent,neutral,missed,previous,slow
 function source(name){
  if(started)root.dataset.faceModel=name
  else delete root.dataset.faceModel
 }
 function release(){
  clearTimeout(timeout)
  session?.abort()
  worker?.terminate()
  session=worker=null
  pending=ready=false
  recent=neutral=null
  previous=slow=0
  missed=-1
  source('mediapipe')
  $('glrInfo').hidden=mode.value!=='glr'
  show(mode.value==='glr'?'开启摄像头后加载':'478 个关键点')
 }
 function tooSlow(){
  mode.value='mediapipe'
  release()
  show('GLR 延迟过高 · 已恢复 MediaPipe')
  msg('面部追踪延迟过高，已恢复原版。可关闭手部跟踪后重试',3800)
 }
 function failed(error){
  console.warn('GLR-Small unavailable',error)
  mode.value='mediapipe'
  release()
  show('已恢复 MediaPipe · 请检查网络或 WebGPU 支持')
  msg('GLR-Small 不可用，已恢复 MediaPipe',3200)
 }
 function wait(ms){
  clearTimeout(timeout)
  timeout=setTimeout(()=>failed(Error('GLR timeout')),ms)
 }
 async function sync(){
  release()
  if(!started||mode.value!=='glr')return
  session=new AbortController()
  const {signal}=session
  show('正在加载 GLR-Small · 原版跟踪中')
  wait(190000)
  try{
   const {glr}=await readTracking(signal,'glr')
   if(signal.aborted)return
   const url=URL.createObjectURL(new Blob([glr],{type:'text/javascript'}))
   signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
   worker=new Worker(url,{name:'GLR-Small'})
   worker.onerror=e=>{if(!signal.aborted)failed(e.message)}
   worker.onmessage=({data})=>{
    if(signal.aborted)return
    if(data.error){failed(data.error);return}
    if(data.status){wait(190000);show(data.status+' · 原版跟踪中');return}
    clearTimeout(timeout)
    if(data.ready){
     ready=true
     show('WebGPU 已就绪 · 请正对镜头')
     return
    }
    pending=false
    const now=performance.now()
    if(!data.sample||data.time<=missed){
     recent=null
     source('mediapipe')
     show('暂用原版 · 请正对镜头')
     return
    }
    if(now-data.time>=expiry){
     recent=null
     source('mediapipe')
     show('GLR 延迟较高 · 暂用原版')
     if(++slow>=4)tooSlow()
     return
    }
    slow=0
    recent=data
    const hz=previous?Math.round(1000/(now-previous)):0
    if(!previous)msg('GLR-Small 已启用 · 请睁眼、闭嘴后校准',3200)
    previous=now
    source('glr')
    show('729 点 · WebGPU'+(hz?' · 增强 '+hz+' fps':'')+(neutral?'':' · 请校准'))
   }
   worker.postMessage({init:true})
  }catch(e){if(!signal.aborted)failed(e)}
 }
 mode.onchange=sync
 release()
 return {
  start(){started=true;sync()},
  stop(){started=false;release()},
  get needsFrame(){return ready&&!pending},
  sample({f,time,crop,cropError}){
   if(!ready){crop?.close();return}
   if(cropError){failed(cropError);return}
   if(!f){
    missed=time
    recent=null
    source('mediapipe')
    show('等待面部入镜')
   }
   if(!f||!crop||pending){crop?.close();return}
   pending=true
   if(!previous&&!slow)show('正在识别第一帧 · 原版跟踪中')
   wait(60000)
   try{worker.postMessage({crop,time},[crop])}
   catch(e){crop.close();failed(e)}
  },
  calibrate(now){
   neutral=recent&&now-recent.time<expiry?recent.sample:null
  },
  refine(face,base,now){
   if(!face||!recent)return face
   const weight=Math.min(1,(expiry-(now-recent.time))/fade)
   if(weight<=0){
    recent=null
    show('等待新一帧 · 暂用原版')
    source('mediapipe')
    return face
   }
   return refineFace(face,recent.sample,neutral,base,weight)
  }
 }
}
