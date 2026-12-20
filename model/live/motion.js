import * as T from 'three'
import {liveBudget} from './live-budget.mjs'

import {createBodyDriver,createCameraMatch} from './body-motion.mjs'
import {createGlrCapture} from './glr-capture.mjs'
import {createHmrCapture} from './hmr-capture.mjs'
import {handCapture} from './hand-capture.mjs'
import {createFaceDriver, poseHead, rehearsal} from './face-motion.mjs'
import {relaxedArm} from './elbow.js'

export function bindMotion(root, view, readTracking, signal) {
const {renderer,scene,camera,controls,ground,setview,ui}=view
const {selectShot}=ui
const bone=name=>view.rig.bone(name)
const $=id=>root.querySelector('#'+id)
let shot=ui.shot,demo=true,cam=false,stream,worker,hot=false,busy=false,stamp=0,face=null,body=null,ft=0,bt=0,base={},lastCapture=-1,lastMessage=0
let arms={}
const budget=liveBudget()
function liveStats(now){
 const rates=budget.sample(now)
 if(!rates)return
 const fps=v=>v===0?'0':v<1?v.toFixed(1):Math.round(v)
 $('fps').textContent='画面 '+fps(rates.render)+' · 面捕 '+fps(rates.face)+' fps'
 const ratio=budget.ratio(width,height,devicePixelRatio)
 if(Math.abs(renderer.getPixelRatio()-ratio)>.01)renderer.setPixelRatio(ratio)
}
let delay=150,prevResult=0,average=.02,lowered=false
const video=$('input'),clock=new T.Clock()
let match=createCameraMatch(camera,controls,bone)
let stabilize=createBodyDriver()
const state={},sat=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const mix=(name,value,speed=1)=>state[name]=T.MathUtils.lerp(state[name]??value,Number.isFinite(value)?value:0,sat(speed))
const active=(el,yes)=>el.classList.toggle('ok',yes)
const message=$('msg')
function msg(text,delay=0){
 if(!delay&&performance.now()<=lastMessage)return
 if(message.textContent!==text)message.textContent=text
 lastMessage=performance.now()+delay
}
const viewport=$('viewport')
let width=innerWidth,height=innerHeight,homeDistance=1
function zoomLabel(){
 const ratio=homeDistance/controls.getDistance()
 const text=Math.round(100*ratio)+'%'
 if($('scale').textContent!==text)$('scale').textContent=text
 $('zoomIn').disabled=ratio>=3.99
 $('zoomOut').disabled=ratio<=.501
}
function zoom(amount){
 const ratio=amount?sat(homeDistance/controls.getDistance()*amount,.5,4):1
 camera.position.sub(controls.target).setLength(homeDistance/ratio).add(controls.target)
 controls.update()
}
$('scale').onclick=()=>zoom(0)
$('zoomIn').onclick=()=>zoom(1.15)
$('zoomOut').onclick=()=>zoom(1/1.15)
controls.addEventListener('change',zoomLabel)
function framing(i=shot,preserve=false){
 shot=i
 selectShot(i)
 const aspect=width/height,full=i===1,face=i===2
 const clean=root.classList.contains('hide')
 const small=width<=720, short=height<430
 const toolbar=!clean&&root.querySelector('.shots').offsetHeight
 const top=clean?height*.035:short?height*.09:small?(cam?88:66):height*.068
 const bottom=toolbar?toolbar+(short?15:42):height*.045
 const model=view.rig.frame
 let focus,span,across,cx=0,cz
 if(model){
  const {head,centre}=model
  const point=face?head:centre
  cx=point.x;cz=point.z
  span=full?model.height*1.035:face?Math.max(.26*model.height,2.2*(model.top-head.y)):.57*model.height
  focus=full?(model.top+model.bottom)/2:model.top-span*.5
  across=model.height*(full?.61:face?.24:.4)
 }else{
  span=full?1.965:face?.57:1.04
  focus=full?.946:1.93-span*.5
  across=full?1.19:face?.38:.635
  cz=full?0:.044
 }
 const usable=Math.max(height*.5,height-top-(full?bottom:0))
 const h=Math.max(span*height/usable,across/aspect)
 const cy=full?focus+(top-bottom)*.5*h/height:Math.min(focus+top*.5*h/height,focus+span*.5-h*(.5-top/height))
 const distance=h/(2*Math.tan(camera.fov*Math.PI/360))
 controls.minDistance=distance/4
 controls.maxDistance=distance*2
 if(preserve){
  const delta=camera.position.clone().sub(controls.target).multiplyScalar(distance/homeDistance)
  controls.target.y+=cy-preserve.cy
  camera.position.copy(controls.target).add(delta)
  controls.update()
 }else setview(0,cy,h,'stand',0,cx,cz)
 homeDistance=distance
 previousFrame={cy}
 zoomLabel()
}
let previousFrame
function resize(){
 if(!viewport.clientWidth||!viewport.clientHeight)return
 width=viewport.clientWidth;height=viewport.clientHeight
 renderer.setSize(width,height,false)
 camera.aspect=width/height
 camera.updateProjectionMatrix()
 refreshFraming()
}
function refreshFraming(){
 if(controls.enabled&&!signal.aborted)framing(shot,previousFrame)
}
const observer=new ResizeObserver(resize)
observer.observe(viewport)
signal.addEventListener('abort',()=>{
 observer.disconnect()
 controls.removeEventListener('change',zoomLabel)
},{once:true})
function motionLabel(state,text){
 $('motion').dataset.state=state
 $('motion').setAttribute('aria-label',text)
 $('motion').querySelector('span').textContent=text
 root.toggleAttribute('data-paused',state==='play')
}
function updateMatch(reset=false){
 if(!cam||!$('match').checked||!body||!bodyFresh(performance.now(),bt))return false
 const ok=match.sample(body,bt,+$('lens').value,reset)
 if(ok)selectShot(-1)
 root.querySelector('.zoom').hidden=ok||!controls.enabled
 return ok
}
function setMatch(enabled){
 $('match').checked=enabled
 $('lensPanel').hidden=!enabled
 if(!enabled){
  match.clear()
  root.querySelector('.zoom').hidden=false
 }
 else if(!updateMatch(true))msg('匹配镜头需要开启摄像头并露出双肩',2100)
}
$('match').onchange=()=>{
 setMatch($('match').checked)
 if(!$('match').checked)framing()
}
$('lens').addEventListener('input',()=>updateMatch(true),{signal})
ui.frame=number=>{setMatch(false);framing(number)}
ui.background=bg=>{ground.visible=bg!=='green'}
ui.background(root.querySelector('[data-bg].selected').dataset.bg)
signal.addEventListener('abort',()=>{ui.frame=ui.background=null},{once:true})
$('self').onclick=()=>{$('self').textContent=video.classList.toggle('off')?'查看摄像头':'隐藏摄像头'}

// Distinguish a slow, successful inference from an explicit miss.
// The pose worker deliberately skips some input frames.
let lastPose=0
const faceAge=()=>glr.active?420:sat(delay*2.5,155,ft===prevResult?1650:430)
const bodyAge=()=>sat(delay*3.5,430,bt===lastPose?1650:700)
// A pending inference is not a miss. On a slow GPU the next frame can
// take longer than the expiry time. Never extend an explicit miss.
function available(now,time,latest,age,waiting=busy){
 return time>0&&(now-time<age||(waiting&&time===latest&&now-time<8000))
}
function faceFresh(now){
 return glr.active ? ft>0&&now-ft<faceAge() : available(now,ft,prevResult,faceAge())
}
function bodyFresh(now,time){
 return available(now,time,lastPose,bodyAge(),hmr.active?hmr.pending:busy)
}
function calibrate(){
 if(!face||!faceFresh(performance.now())){msg('请面向镜头，让双眼和嘴巴清晰入镜',2250);return}
 if(Math.max(face.l,face.r)>.55){msg('请睁开双眼后再校准',1900);return}
 const b=bodyFresh(performance.now(),bt)?body:null
 if($('match').checked&&(!b||!updateMatch(true))){
  msg('请露出双肩，保持身体直立后再校准',2250);return
 }
 if(glr.active){
  if(face.jaw>.43||face.tongueOut>.1){msg('请收回舌头、轻闭嘴巴后校准',2000);return}
  face=glr.calibrate()
  if(!face){msg('请正对镜头后重试',1800);return}
 }
 base={...face,sy:b?.yaw??0,sl:b?.lean??0,sp:b?.hip?b.pitch:0,levelGaze:!b?.hip}
 msg('已校准 · 试试眨眼、张嘴和转肩',2300)
}
$('zero').onclick=()=>{setMatch(false);framing();if(cam)msg('已重置镜头',1250)}
$('motion').onclick=()=>{
 if(cam){calibrate();return}
 demo=!demo;motionLabel(demo?'pause':'play',demo?'暂停演示':'继续演示')
 msg(demo?'动作演示中':'演示已暂停',80)
}
const hands=handCapture($,bone,readTracking,now=>body&&bodyFresh(now,bt)?body.wrists:undefined)
function resetBody(){
 stabilize=createBodyDriver()
 body=null;arms={};bt=lastPose=0
 // Leave face calibration intact across changes of the body coordinate frame.
 base={...base,sy:0,sl:0,sp:0,levelGaze:false}
 if(!controls.enabled){
  match.clear()
  root.querySelector('.zoom').hidden=false
  if(!signal.aborted)framing()
 }
}
function applyBody(sample,captured,now){
 if(sample===undefined)return
 lastPose=now
 if(!sample)return
 body=stabilize(sample,captured,base.sp??0)
 bt=now
 updateMatch()
 for(const side of ['left','right']){
  if(sample[side])arms[side]={pose:sample[side],time:now}
 }
}
const glr=createGlrCapture(root,$,readTracking,msg,sample=>{
 if(sample){budget.tracked();face=sample;ft=glr.active?performance.now():prevResult}
 else if(glr.active){face=null;ft=0}
},()=>{
 face=null;ft=0
 const {sy,sl,sp,levelGaze}=base
 base={sy,sl,sp,levelGaze}
})
const hmr=createHmrCapture(root,$,readTracking,applyBody,resetBody,msg)
let session
function stop(text){
 glr.stop()
 hmr.stop()
 hands.stop()
 session?.abort()
 session=null
 delete root.dataset.inference
 if(hot&&!signal.aborted){
  budget.reset(performance.now())
  renderer.setPixelRatio(budget.ratio(width,height,devicePixelRatio))
  lowered=false
 }
 const wasMatched=!controls.enabled
 cam=false;hot=false;busy=false;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;stream=null;worker?.terminate();worker=null
 match.clear()
 root.querySelector('.zoom').hidden=false
 if(!signal.aborted){
  if(wasMatched)framing()
  else refreshFraming()
 }
 face=body=null;base={};arms={};lastCapture=-1;ft=bt=lastPose=0;prevResult=0;delay=150;demo=true
 $('readout').hidden=true;$('fps').textContent='';$('cam').classList.remove('on');$('cam').disabled=!renderer.backend.isWebGPUBackend;$('cam').querySelector('span').textContent='开启摄像头'
 motionLabel('pause','暂停演示');$('mode').querySelector('i').classList.remove('active')
 if(renderer.backend.isWebGPUBackend)msg(text||'动作演示中',2600)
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
  // Load only the selected face solver, in parallel with the box detector and Pose Lite.
  glr.start()
  const files=await readTracking(cameraSignal)
  if(cameraSignal.aborted)return
  const urls=[]
  function objectURL(key,type='text/javascript'){
   const url=URL.createObjectURL(new Blob([files[key]],{type}))
   urls.push(url)
   return url
  }
  cameraSignal.addEventListener('abort',()=>urls.forEach(url=>URL.revokeObjectURL(url)),{once:true})
  const init={locator:files.locator,pose:files.pose,vision:objectURL('vision')}
  worker=new Worker(objectURL('track'))
  worker.onerror=e=>{if(!cameraSignal.aborted)fail(e)}
  worker.onmessage=e=>{
   if(cameraSignal.aborted){e.data.frame?.close();e.data.crop?.close();return}
   const {ready,error}=e.data
   if(error){fail(Error(error));return}
   if(ready){
    root.dataset.inference='WebGPU'
    hot=true;hands.start(init);hmr.start()
    budget.reset(performance.now())
    lowered=true
    msg('正视镜头，露出双肩，放松嘴巴后点校准',3000)
    return
   }
   if('crop' in e.data){glr.sample(e.data);return}
   busy=false;const time=performance.now()
   if(prevResult)delay=delay*.64+.36*Math.min(2200,time-prevResult)
   prevResult=time
   glr.sample(e.data)
   hmr.sample(e.data,time)
  }
  worker.postMessage({init},[init.locator,init.pose])
  cam=true;demo=false
  refreshFraming()
  motionLabel('calibrate','校准');$('readout').hidden=false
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
  const owner=session
  queue.onSubmittedWorkDone().then(()=>{
   pendingDraw=false
   if(owner&&owner===session&&hot)budget.rendered()
  },()=>{pendingDraw=false})
 }else if(cam)budget.rendered()
}
async function consume(now){
 if(busy||!hot||now-stamp<20||lastCapture===video.currentTime||video.readyState<2)return
 const {poseDue,faceDue}=budget.request(now,glr.available)
 if(!poseDue&&!faceDue)return
 lastCapture=video.currentTime;stamp=now;busy=true
 const source=worker
 try{const frame=await createImageBitmap(video)
 if(source!==worker||!cam){frame.close();return}
 const transfer=[frame]
 const request=faceDue?glr.request(transfer):{}
 worker.postMessage({frame,time:Math.round(now),poseDue,refine:hmr.needsFrame,...request},transfer)
 }catch(e){if(source===worker)fail(e)}
}
const drive=createFaceDriver()
let elapsed=0,lastDraw=0
function draw(){
 const now=performance.now()
 if(cam&&now-lastDraw<hmr.frameInterval(now)){
  frameId=requestAnimationFrame(draw)
  return
 }
 const delta=clock.getDelta(),dt=Math.min(.09,delta)
 if(delta>0 && delta<2.5)average=average*.89+delta*.11
 // Restore the fine surface detail for paused inspection, even if a
 // slow frame during the demo reduced the live rendering resolution.
 if(!demo&&!cam&&lowered){
   renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(width*height))))
   lowered=false
 }
 if(demo&&!cam&&average>.068 && !lowered && elapsed>.48){
   lowered=true
   renderer.setPixelRatio(Math.max(.52,Math.min(1,Math.sqrt(445000/(width*height)))))
 }
 if(cam&&hot){liveStats(now);consume(now);hands.capture(video,now)}
 elapsed+=dt
 const t=elapsed,ease=Number($('ease').value),sm=1-Math.exp(-dt/(.028+.19*ease))
 // A long GPU frame can span the entire dropout grace period.
 // Present each new result at least once, then expire stale samples.
 const f=cam&&face&&(ft>lastDraw||faceFresh(now))?face:null
 const b=cam&&body&&(bt>lastDraw||bodyFresh(now,bt))?body:null
 if(cam&&hot){
  active($('fd'),!!f);active($('bd'),!!b)
  const waiting=busy&&prevResult&&now-prevResult>faceAge()
  msg(waiting?'等待下一帧识别结果…':f?(b?(hmr.active?'跟踪中 · InstantHMR':'跟踪中 · 面部与躯干'):'面部跟踪中 · 退后一些让双肩入镜'):(b?'躯干跟踪中 · 请正视镜头':'寻找面部与双肩…'))
 }
 const {rig}=view
 const {setLegs,fitArm,trackedArm}=rig
 rig.reset()
 // Avoid forcing the S18 jaw clearance on imported avatars without a tongue.
 const input=f?.tongueOut&&!rig.vrm.expressionManager?.getExpression('tongueOut')?{...f,tongueOut:0}:f
 const head=drive(input,base,dt,ease,Number($('gain').value),demo?rehearsal(t):null)
 // A nose moving across the image does not imply a shoulder tilt.
 // If tracking is lost, release to neutral instead of changing drivers.
 const torsoEase=cam&&!b?1-Math.exp(-dt/.38):sm
 const lean=mix('lean',b?sat(b.lean-(base.sl??0),-.5,.5):demo?.03*Math.sin(t*Math.PI/3):0,torsoEase)
 const sy=mix('sy',b?sat(b.yaw-(base.sy??0),-.8,.8):demo?.32*head.yaw:0,torsoEase)
 const sp=mix('sp',b?sat(b.pitch-(base.sp??0),-.45,.5):0,torsoEase)
 const follow=mix('follow',(!f&&b) ? .9 : 0,sm)
 poseHead(bone,head,lean,sy,sp,follow)
 // Both ankles must be in view. Half-body tracking and dropouts ease
 // back to neutral instead of extrapolating occluded legs.
 const tracked=$('legs').checked&&b?.legs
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
  const a=b&&$('arms').checked&&last&&(last.time>lastDraw||bodyFresh(now,last.time))?trackedArm(last.pose):null,go=s===1?wave:0
  const down=mix('down'+side,a?a.swing:T.MathUtils.lerp(relaxedArm.swing,.632,go),sm)
  const forward=mix('fwd'+side,a?a.lift:T.MathUtils.lerp(relaxedArm.lift,.29,go),sm)
  const bend=mix('bend'+side,a?a.flex:T.MathUtils.lerp(relaxedArm.flex,1.91,go),sm)
  const up=mix('up'+side,a?a.up:go,sm)
  const rest=mix('rest'+side,a?0:1-go,sm)
  const turn=mix('turn'+side,a?.turn??0,sm)
  const plane=mix('plane'+side,go,sm)
  for(const fn of ['Index','Middle','Ring','Little'])for(const part of ['Proximal','Intermediate','Distal'])bone(side+fn+part)?.rotation.set(0,0,-s*(.19-.155*up))
  const wrist=hands.drive(side,s,now,dt,ease,up,a)
  fitArm(side,s,down,forward,bend,plane,up,go*.28*Math.sin(6*t),rest,turn,wrist)
 }
 fitArm.separate?.()
 rig.driveFace(head.expressions)
 if(cam){$('mt').value=head.tongueOut;$('mm').value=head.jaw;$('mb').value=Math.max(head.left,head.right);$('ms').value=b?sat(Math.abs(lean)*2+Math.abs(sy)):0}
 lastDraw=now
 rig.update(dt)
 if(!match.draw(dt,base))controls.update()
 present()
 frameId=requestAnimationFrame(draw)
}
if(viewport.clientWidth)resize()
else framing()
if(!queue){
 $('handStatus').textContent='跟踪需要 WebGPU'
 $('cam').disabled=true
 $('hands').disabled=true
 $('faceModel').disabled=true
 $('faceStatus').textContent='跟踪需要 WebGPU'
 $('bodyModel').disabled=true
 $('bodyStatus').textContent='跟踪需要 WebGPU'
 msg('当前为 WebGL 预览，摄像头动捕需要 WebGPU',Infinity)
}
draw()
return function avatarChanged(){
 match.clear()
 match=createCameraMatch(camera,controls,bone)
 const frame=view.rig.frame
 ground.position.set(frame?.centre.x??0,(frame?.bottom??0)+.002,frame?.centre.z??0)
 ground.scale.setScalar(frame?frame.height/1.87:1)
 framing()
 if($('match').checked)updateMatch(true)
}
}
