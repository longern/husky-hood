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
 const message=$('msg'),light=$('mode').querySelector('i')
 let current,driver,lastMessage=0,noticeTimer
 function clearNotice(){
  clearTimeout(noticeTimer)
  delete root.dataset.notice
 }
 signal.addEventListener('abort',clearNotice,{once:true})
 function msg(text,delay=0,notice=true){
  if(!delay&&performance.now()<=lastMessage)return
  if(message.textContent!==text)message.textContent=text
  // The mobile preview has no permanent rehearsal badge. Preserve
  // prompts (e.g. calibration without a camera) and WebGL warnings.
  if(notice&&!root.dataset.camera&&delay>100&&!signal.aborted){
   clearNotice()
   root.dataset.notice=''
   if(Number.isFinite(delay))noticeTimer=setTimeout(clearNotice,delay)
  }
  lastMessage=performance.now()+delay
 }
 const glr=createGlrCapture(root,$,readTracking,msg,
  sample=>driver?.face(sample),()=>driver?.resetFace())
 const hmr=createHmrCapture(root,$,readTracking,
  (...args)=>driver?.body(...args),()=>driver?.resetBody(),msg)
 const hands=handCapture($,readTracking,now=>driver?.wrists(now))
 $('self').onclick=()=>{
  $('self').textContent=video.classList.toggle('off')?'查看摄像头':'隐藏摄像头'
 }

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
  delete root.dataset.camera
  video.classList.add('off')
  $('self').textContent='查看摄像头'
  $('readout').hidden=true
  ui.cameraSetup(false)
  light.classList.remove('active')
  button.classList.remove('on')
  label('开启摄像头')
  if(text)root.dataset.camera='error'
  msg(text||(root.hasAttribute('data-paused')?'演示已暂停':'动作演示中'),2600,false)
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
  root.dataset.camera='tracking'
  ui.cameraSetup(false)
  driver.start(current.worker)
  msg('正视镜头，露出双肩，放松嘴巴后点校准',3000)
 }
 async function start(){
  if(current){stop();return}
  if(!navigator.mediaDevices?.getUserMedia)return stop('请使用 HTTPS 或 localhost 打开摄像头')
  const session={controller:new AbortController(),ready:false,running:false}
  current=session
  const {signal}=session.controller
  clearNotice()
  root.dataset.camera='requesting'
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
   root.dataset.camera='setup'
   light.classList.add('active')
   $('readout').hidden=false
   ui.cameraSetup(true)
   msg('正在准备人脸和姿态模型…',3000)

   // No tracker assets are requested until the user has a working camera.
   glr.start()
   const pose=$('bodyModel').value==='full'?'full':'lite'
   const [files,weights]=await Promise.all([readTracking(signal),readTracking(signal,pose)])
   if(signal.aborted)return
   function objectURL(key){
    const url=URL.createObjectURL(new Blob([files[key]],{type:'text/javascript'}))
    signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
    return url
   }
   const init={locator:files.locator,person:files.person,landmarks:weights[pose],vision:objectURL('vision')}
   const worker=session.worker=new Worker(objectURL('track'))
   worker.onerror=e=>{if(!signal.aborted)fail(e)}
   worker.onmessage=({data})=>{
    if(signal.aborted){data.frame?.close();data.crop?.close();return}
    if(data.error){fail(Error(data.error));return}
    if(data.ready){
     session.ready=true
     root.dataset.inference='WebGPU'
     hands.start(init)
     hmr.start(pose)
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
   worker.postMessage({init},[init.locator,init.person,init.landmarks])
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
