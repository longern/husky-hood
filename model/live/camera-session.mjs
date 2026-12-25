import {createGlrCapture} from './glr-capture.mjs'
import {createHmrCapture} from './hmr-capture.mjs'
import {handCapture} from './hand-capture.mjs'

// The studio owns the stream, even if the renderer module hasn't arrived.
// A new permission request gets its own lifetime, including late replies.
export function createCameraSession(root,$,ui,readTracking,signal){
 const button=$('cam'),caption=button.querySelector('span'),video=$('input')
 function label(text){
  button.title=caption.textContent=text
 }
 label(caption.textContent)
 const msg=ui.tracking.notify,faceOnly=$('faceOnly')
 let current,driver
 const glr=createGlrCapture(root,$,readTracking,msg,
  sample=>driver?.face(sample),()=>driver?.resetFace(),ui.tracking.faceSource)
 const hmr=createHmrCapture(root,$,readTracking,
  (...args)=>driver?.body(...args),()=>driver?.resetBody(),msg)
 const hands=handCapture($,readTracking,now=>driver?.wrists(now))
 faceOnly.addEventListener('change',()=>{
  if(!current?.ready)return
  hmr.pause(faceOnly.checked)
  if(faceOnly.checked)hands.stop()
  else hands.start(current)
 },{signal})

 function stop(text){
  const session=current
  current=null
  if(session){
   session.controller.abort()
   session.worker?.terminate()
   session.stream?.getTracks().forEach(track=>track.stop())
   video.srcObject=null
   glr.stop()
   hmr.stop()
   hands.stop()
   if(session.running)driver.stop()
  }
  delete root.dataset.inference
  ui.cameraState(text?'error':'')
  button.classList.remove('on')
  label('开启摄像头')
  if(text)msg(text,Infinity)
 }
 function disable(text){
  stop(text)
  driver=null
  button.disabled=true
 }
 function fail(error){
  const tips={NotAllowedError:'没有摄像头权限，请在浏览器设置中允许访问',NotFoundError:'没有检测到摄像头',NotReadableError:'摄像头正在被占用，请关闭其他使用它的软件'}
  if(/WebGPU/.test(error.message))return stop('WebGPU 跟踪不可用，请检查设备和浏览器支持')
  stop(tips[error.name]||'跟踪未能启动，请检查网络或用新版 Chrome、Edge 重试')
 }

 // The first draw and tracker startup can finish in either order. Don't
 // accumulate stale frames or compete with shader warm-up for every frame.
 function connect(){
  if(!driver||!current?.ready||current.running)return
  current.running=true
  ui.cameraState('tracking')
  driver.start(current.worker)
 }
 async function start(){
  if(current){stop();return}
  if(!navigator.mediaDevices?.getUserMedia)return stop('请使用 HTTPS 或 localhost 打开摄像头')
  const session={controller:new AbortController(),ready:false,running:false}
  current=session
  const {signal}=session.controller
  ui.cameraState('requesting')
  label('取消开启')
  msg('等待摄像头授权 · 仅在本机处理',2500)
  try{
   const input=await navigator.mediaDevices.getUserMedia({
    video:{width:{ideal:640},height:{ideal:480},facingMode:'user',frameRate:{ideal:30}},audio:false
   })
   if(signal.aborted){input.getTracks().forEach(t=>t.stop());return}
   session.stream=input
   const track=input.getVideoTracks()[0]
   if(!track||track.readyState==='ended')return stop('摄像头已断开')
   track.addEventListener('ended',()=>stop('摄像头已断开'),{signal})
   button.classList.add('on')
   label('关闭摄像头')
   video.srcObject=input
   await video.play()
   if(signal.aborted)return
   ui.cameraState('setup')
   msg('正在准备追踪模型…',3000)

   // No tracker assets are requested until the user has a working camera.
   glr.start()
   const pose=faceOnly.checked?null:$('bodyModel').value==='full'?'full':'lite'
   const [files,weights]=await Promise.all([readTracking(signal),pose&&readTracking(signal,pose)])
   if(signal.aborted)return
   function objectURL(key){
    const url=URL.createObjectURL(new Blob([files[key]],{type:'text/javascript'}))
    signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
    return url
   }
   session.vision=objectURL('vision')
   const init={locator:files.locator,person:files.person,landmarks:weights?.[pose],vision:session.vision}
   const worker=session.worker=new Worker(objectURL('track'))
   worker.onerror=e=>{if(!signal.aborted)fail(e)}
   worker.onmessage=({data})=>{
    if(signal.aborted){data.frame?.close();data.crop?.close();return}
    if(data.error){fail(Error(data.error));return}
    if(data.ready){
     session.ready=true
     root.dataset.inference='WebGPU'
     if(!faceOnly.checked)hands.start(session)
     hmr.start(pose,faceOnly.checked)
     if(!driver)msg('摄像头已就绪 · 角色显示后自动跟踪',3000)
     connect()
     return
    }
    if('crop' in data){glr.sample(data);return}
    const now=performance.now()
    driver.result(now)
    glr.sample(data)
    hmr.sample(data,now)
   }
   worker.postMessage({init},[init.locator,init.person,init.landmarks].filter(Boolean))
  }catch(error){if(!signal.aborted)fail(error)}
 }
 button.onclick=start
 window.addEventListener('pagehide',()=>{if(current)stop()},{signal})
 signal.addEventListener('abort',()=>disable(),{once:true})
 return {
  glr,hmr,hands,msg,fail,disable,
  enable(){button.disabled=!navigator.gpu},
  attach(binding){driver=binding;connect()}
 }
}
