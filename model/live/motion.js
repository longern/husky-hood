import * as T from 'three'

import {handCapture} from './hand-capture.mjs'
import {createFaceDriver, poseHead, rehearsal} from './face-motion.mjs'
import {relaxedArm,trackedArm,createArmDriver} from './elbow.js'

export function bindMotion(root, view, readTracking, signal) {
const {renderer,scene,camera,controls,ground,vrm,bone,expr,setArm,setview,flex,setLegs}=view
const $=id=>root.querySelector('#'+id)
let shot=0,demo=true,cam=false,stream,worker,hot=false,busy=false,stamp=0,face=null,body=null,ft=0,bt=0,base={},lastCapture=-1,lastMessage=0,frameStart=0,count=0
let arms={}
let delay=150,prevResult=0,average=.02,lowered=false
const video=$('input'),clock=new T.Clock()
const state={},sat=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const mix=(name,value,speed=1)=>state[name]=T.MathUtils.lerp(state[name]??value,Number.isFinite(value)?value:0,sat(speed))
const active=(el,yes)=>el.classList.toggle('ok',yes)
const msg=(s,delay=0)=>{if(delay||performance.now()>lastMessage){$('msg').textContent=s;lastMessage=performance.now()+delay}}
function framing(i=shot){
 shot=i
 root.querySelectorAll('[data-shot]').forEach(el=>el.classList.toggle('selected',+el.dataset.shot===i))
 const aspect=innerWidth/innerHeight
 let [cy,height,width]=[[1.42,1.21,.68],[.932,2.54,.94],[1.662,.605,.37]][i]
 if(i===1){
  const top=innerWidth<700?82:42,bottom=innerHeight<531?108:154
  const span=Math.max(210,innerHeight-top-bottom)
  const h=Math.max(1.965*innerHeight/span,1.49/aspect)
  setview(0,.946+(top-bottom)*.5*h/innerHeight,h)
  return
 }
 const h=Math.max(height,width/aspect)
 if(i===0 && aspect<.57)cy=1.933-h*.43
 setview(0,cy+.035*h,h)
}
function setClean(enabled){
 root.classList.toggle('hide',enabled)
 root.getRootNode().host?.toggleAttribute('data-clean',enabled)
}
function show(){setClean(false)}
$('clean').onclick=()=>{$('panel').hidden=true;setClean(true)}
$('back').onclick=show
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 if(root.classList.contains('hide')||!$('panel').hidden){
  e.preventDefault()
  show()
  $('panel').hidden=true
 }
},{signal})
let tap=0
renderer.domElement.addEventListener('pointerdown',()=>{if(performance.now()-tap<310)show();tap=performance.now();$('panel').hidden=true})
$('prefs').onclick=()=>{$('panel').hidden=!$('panel').hidden}
root.querySelectorAll('[data-shot]').forEach(el=>el.onclick=()=>framing(+el.dataset.shot))
root.querySelectorAll('[data-bg]').forEach(el=>el.onclick=()=>{
 root.classList.remove('green','dark');if(el.dataset.bg)root.classList.add(el.dataset.bg)
 ground.visible=el.dataset.bg!=='green'
 root.querySelectorAll('[data-bg]').forEach(e=>e.classList.toggle('selected',el===e))
})
$('self').onclick=()=>{$('self').textContent=video.classList.toggle('off')?'查看摄像头':'隐藏摄像头'}
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();framing()},{signal})
// Distinguish a slow, successful inference from an explicit miss.
// The pose worker deliberately skips some input frames.
let lastPose=0
const faceAge=()=>sat(delay*2.5,155,ft===prevResult?1650:430)
const bodyAge=()=>sat(delay*3,260,bt===lastPose?1650:560)
function calibrate(){
 if(!face||performance.now()-ft>faceAge()){msg('请面向镜头，让双眼和嘴巴清晰入镜',2250);return}
 if(Math.max(face.l,face.r)>.55){msg('请睁开双眼后再校准',1900);return}
 const b=performance.now()-bt<bodyAge()?body:null
 base={...face,sy:b?.yaw??0,sl:b?.lean??0,sp:b?.pitch??0}
 msg('已校准 · 试试眨眼、张嘴和转肩',2300)
}
$('zero').onclick=()=>{framing();if(cam)msg('已重置镜头',1250)}
$('motion').onclick=()=>{
 if(cam){calibrate();return}
 demo=!demo;$('motion').textContent=demo?'暂停演示':'动作演示'
 msg(demo?'自动演示 · 摄像头未开启':'静态查看 · 拖动旋转角色',80)
}
const hands=handCapture($,bone,readTracking,now=>body&&now-bt<bodyAge()?body.wrists:undefined)
let session
function stop(text){
 hands.stop()
 session?.abort()
 session=null
 delete root.dataset.inference
 cam=false;hot=false;busy=false;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;stream=null;worker?.terminate();worker=null
 face=body=null;base={};arms={};lastCapture=-1;ft=bt=lastPose=0;count=0;prevResult=0;delay=150;demo=true
 $('readout').hidden=true;$('fps').textContent='';$('cam').classList.remove('on');$('cam').disabled=!renderer.backend.isWebGPUBackend;$('cam').querySelector('span').textContent='开启摄像头'
 $('motion').textContent='暂停演示';$('zero').textContent='回正';$('mode').querySelector('i').classList.remove('active')
 if(renderer.backend.isWebGPUBackend)msg(text||'自动演示 · 摄像头未开启',2600)
}
function fail(e){
 console.error(e)
 const tips={NotAllowedError:'没有摄像头权限，请在浏览器设置中允许访问',NotFoundError:'没有检测到摄像头',NotReadableError:'摄像头正在被占用，请关闭其他使用它的软件'}
 if(/WebGPU/.test(e.message))return stop('WebGPU 跟踪不可用，请检查设备和浏览器支持')
 stop(tips[e.name]||'跟踪未能启动，请检查网络或用新版 Chrome、Edge 重试')
}
async function start(){
 if(session){stop();return}
 session=new AbortController()
 const cameraSignal=session.signal
 $('cam').disabled=true;msg('等待摄像头授权 · 仅在本机处理',2500)
 try{
  if(!renderer.backend.isWebGPUBackend){stop('摄像头动捕需要支持 WebGPU 的设备与浏览器');return}
  if(!navigator.mediaDevices?.getUserMedia){stop('请使用 HTTPS 或 localhost 打开摄像头');return}
  const input=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user',frameRate:{ideal:30}},audio:false})
  if(cameraSignal.aborted){input.getTracks().forEach(t=>t.stop());return}
  stream=input
  video.srcObject=stream
  await video.play()
  if(cameraSignal.aborted)return
  stream.getVideoTracks()[0].addEventListener('ended',()=>stop('摄像头已断开'),{signal:cameraSignal})
  msg('正在准备人脸和姿态模型…',3000)
  $('cam').disabled=false
  $('cam').classList.add('on')
  $('cam').querySelector('span').textContent='关闭摄像头'
  const files=await readTracking(cameraSignal)
  if(cameraSignal.aborted)return
  const urls=[]
  function objectURL(key,type='text/javascript'){
   const url=URL.createObjectURL(new Blob([files[key]],{type}))
   urls.push(url)
   return url
  }
  cameraSignal.addEventListener('abort',()=>urls.forEach(url=>URL.revokeObjectURL(url)),{once:true})
  const init={face:files.face,pose:files.pose,vision:objectURL('vision')}
  worker=new Worker(objectURL('track'))
  worker.onerror=e=>{if(!cameraSignal.aborted)fail(e)}
  worker.onmessage=e=>{
   if(cameraSignal.aborted)return
   const {ready,f,b,error}=e.data
   if(error){fail(Error(error));return}
   if(ready){
    root.dataset.inference='WebGPU'
    hot=true;hands.start(init);frameStart=performance.now()
    msg('正视镜头，露出双肩，放松嘴巴后点校准',3000)
    return
   }
   busy=false;const time=performance.now()
   if(prevResult)delay=delay*.64+.36*Math.min(2200,time-prevResult)
   prevResult=time
   if(f){face=f;ft=time}
   if(b!==undefined)lastPose=time
   if(b){
    body=b;bt=time
    for(const side of ['left','right']){
     if(b[side])arms[side]={pose:b[side],time}
    }
   }
   count++;if(time-frameStart>=1000){$('fps').textContent=Math.round(1000*count/(time-frameStart))+' fps';frameStart=time;count=0}
  }
  worker.postMessage({init},[init.face,init.pose])
  cam=true;demo=false
  $('motion').textContent='校准';$('zero').textContent='回正';$('readout').hidden=false
  $('mode').querySelector('i').classList.add('active')
 }catch(e){if(!cameraSignal.aborted)fail(e)}
}
$('cam').disabled=false;$('cam').onclick=start
window.addEventListener('pagehide',()=>stop(),{signal})
let frameId,pendingDraw=false
signal.addEventListener('abort',()=>{cancelAnimationFrame(frameId);stop()},{once:true})
const queue=renderer.backend.device?.queue
renderer.onDeviceLost=()=>{
 if(signal.aborted)return
 cancelAnimationFrame(frameId)
 stop('WebGPU 设备已断开，请重新进入动捕')
 $('cam').disabled=true
}
function present(){
 if(pendingDraw||(cam&&!hot))return
 renderer.render(scene,camera)
 // Share GPU time with inference without building a queue of stale poses.
 if(queue){
  pendingDraw=true
  queue.onSubmittedWorkDone().then(()=>{pendingDraw=false},()=>{pendingDraw=false})
 }
}
async function consume(now){
 if(busy||!hot||now-stamp<30||lastCapture===video.currentTime||video.readyState<2)return
 lastCapture=video.currentTime;stamp=now;busy=true
 const source=worker
 try{const frame=await createImageBitmap(video)
 if(source===worker&&cam)worker.postMessage({frame,time:Math.round(now)},[frame]);else frame.close()
 }catch(e){if(source===worker)fail(e)}
}
const drive=createFaceDriver()
const fitArm=createArmDriver(bone,setArm)
let elapsed=0,lastDraw=0
vrm.lookAt.autoUpdate=false
if(vrm.lookAt.applier)vrm.lookAt.applier.applyYawPitch=()=>{}
function draw(){
 const delta=clock.getDelta(),dt=Math.min(.09,delta),now=performance.now()
 if(delta>0 && delta<2.5)average=average*.89+delta*.11
 // Restore the fine surface detail for paused inspection, even if a
 // slow frame during the demo reduced the live rendering resolution.
 if(!demo&&!cam&&lowered){
   renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight))))
   lowered=false
 }
 if((demo||cam)&&average>.068 && !lowered && elapsed>.48){
   lowered=true
   renderer.setPixelRatio(Math.max(.52,Math.min(1,Math.sqrt(445000/(innerWidth*innerHeight)))))
 }
 if(cam){consume(now);hands.capture(video,now)}
 elapsed+=dt
 const t=elapsed,ease=Number($('ease').value),sm=1-Math.exp(-dt/(.028+.19*ease))
 // A long GPU frame can span the entire dropout grace period.
 // Present each new result at least once, then expire stale samples.
 const fresh=(time,age)=>time>lastDraw || now-time<age
 const f=cam&&face&&fresh(ft,faceAge())?face:null
 const b=cam&&body&&fresh(bt,bodyAge())?body:null
 if(cam&&hot){
  active($('fd'),!!f);active($('bd'),!!b)
  const waiting=busy&&prevResult&&now-prevResult>faceAge()
  msg(waiting?'等待下一帧识别结果…':f?(b?'跟踪中 · 面部与躯干':'面部跟踪中 · 退后一些让双肩入镜'):(b?'躯干跟踪中 · 请正视镜头':'寻找面部与双肩…'))
 }
 vrm.humanoid.resetNormalizedPose();vrm.expressionManager.resetValues()
 const head=drive(f,base,dt,ease,Number($('gain').value),demo?rehearsal(t):null)
 const lean=mix('lean',b?sat(b.lean-(base.sl??0),-.5,.5):f?-(f.x-(base.x??.5))*.48:demo?.03*Math.sin(t*Math.PI/3):0,sm)
 const sy=mix('sy',b?sat(b.yaw-(base.sy??0),-.8,.8):demo?.32*head.yaw:0,sm)
 const sp=mix('sp',b?sat(b.pitch-(base.sp??0),-.45,.5):0,sm)
 const follow=mix('follow',(!f&&b) ? .9 : 0,sm)
 poseHead(bone,head,lean,sy,sp,follow)
 // Both ankles must be in view. Half-body tracking and dropouts ease
 // back to neutral instead of extrapolating occluded legs.
 const tracked=$('legs').checked&&b?.legs?.every(Boolean)?b.legs:null
 const legEase=1-Math.exp(-dt/(.095+.18*ease))
 const travel=(v,low,high)=>Math.abs(v)<low?0:Math.sign(v)*Math.min(high,Math.abs(v)-low)
 const legs=[0,1].map(i=>{
  const l=tracked?.[i]
  const hip=mix('hip'+i,l?sat(travel(l.hip,.07,1.34),-.31,1.34):0,legEase)
  const knee=mix('knee'+i,l?sat(l.knee-.075,0,1.83):0,legEase)
  const open=mix('open'+i,l?sat(travel(l.open,.036,.46),-.07,.46):0,legEase)
  const foot=mix('foot'+i,l?travel(l.foot,.09,.42):0,legEase)
  return {hip,knee,open,ankle:sat(hip-knee+foot,-.419,.559)}
 })
 setLegs(legs)
 const wave=demo&&shot!==2?sat((Math.sin(.85*t+.2)-.39)*2.48):0
 for(const [side,s] of [['left',1],['right',-1]]){
  // Ignore one or two dropped arm detections before relaxing the hand.
  const last=arms[side]
  const a=b&&$('arms').checked&&last&&fresh(last.time,bodyAge())?trackedArm(last.pose):null,go=s===1?wave:0
  const down=mix('down'+side,a?a.swing:T.MathUtils.lerp(relaxedArm.swing,.632,go),sm)
  const forward=mix('fwd'+side,a?a.lift:T.MathUtils.lerp(relaxedArm.lift,.29,go),sm)
  const bend=mix('bend'+side,a?a.flex:T.MathUtils.lerp(relaxedArm.flex,1.91,go),sm)
  const up=mix('up'+side,a?a.up:go,sm)
  const rest=mix('rest'+side,a?0:1-go,sm)
  const turn=mix('turn'+side,a?.turn??0,sm)
  const plane=mix('plane'+side,go,sm)
  for(const fn of ['Index','Middle','Ring','Little'])for(const part of ['Proximal','Intermediate','Distal'])bone(side+fn+part).rotation.z=-s*(.19-.155*up)
  const wrist=hands.drive(side,s,now,dt,ease,up,a)
  fitArm(side,s,down,forward,bend,plane,up,go*.28*Math.sin(6*t),rest,turn,wrist)
 }
 flex()
 for(const [name,value] of Object.entries(head.expressions))expr(name,value)
 if(cam){$('mm').value=head.jaw;$('mb').value=Math.max(head.left,head.right);$('ms').value=b?sat(Math.abs(lean)*2+Math.abs(sy)):0}
 lastDraw=now
 vrm.update(dt)
 view.sampleJaw()
 controls.update()
 present()
 frameId=requestAnimationFrame(draw)
}
framing()
if(!queue){
 $('handStatus').textContent='跟踪需要 WebGPU'
 $('cam').disabled=true
 $('hands').disabled=true
 msg('当前为 WebGL 预览，摄像头动捕需要 WebGPU',Infinity)
}
draw()

}
