import * as T from 'three'
import {liveBudget} from './live-budget.mjs'
import {yieldPreview} from './preview-setup.mjs'

import {createBodyDriver,createCameraMatch,torsoBaseline,torsoPose,wrap} from './body-motion.mjs'
import {createFaceDriver} from './face-motion.mjs'
import {relaxedArm,trackedArm} from './elbow.js'
import {gesturePlayer,motionLibrary} from './gestures.mjs'

export async function bindMotion(root, view, capture, signal) {
const {glr,hmr,hands,msg}=capture
const {camera,controls,setview,ui}=view
const {selectShot}=ui
const gestures=gesturePlayer(id=>{
 if(id)root.dataset.gesture=id
 else delete root.dataset.gesture
 ui.updateActions()
},motionLibrary(view,signal),error=>{
 if(signal.aborted)return
 console.warn('Motion unavailable',error)
 ui.hint('动作加载失败，请重试')
})
ui.gesture=gestures.play
ui.selectBase=gestures.select
gestures.select(ui.baseMotion)
function shoulders(a,b){
 const points=view.rig.shoulders
 a.fromArray(points[0])
 b.fromArray(points[1])
}
const $=id=>root.querySelector('#'+id)
let tabletop=0,wideMotion=0,poseShot=1
let fullBody=0,manualShot=false,bodySpan=1
let shot=ui.shot,cam=false,worker,busy=false,stamp=0,face=null,body=null,ft=0,bt=0,base={},lastCapture=-1
let arms={}
const budget=liveBudget()
function liveStats(now){
 const rates=budget.sample(now)
 if(!rates)return
 const fps=v=>v===0?'0':v<1?v.toFixed(1):Math.round(v)
 $('fps').textContent='画面 '+fps(rates.render)+' · 面捕 '+fps(rates.face)+' fps'
 ui.tracking.rates(fps(rates.render),fps(rates.face))
 const ratio=budget.ratio(width,height,devicePixelRatio)
 if(Math.abs(view.ratio-ratio)>.01)view.ratio=ratio
}
let delay=150,prevResult=0,average=.02,lowered=false
const video=$('input'),clock=new T.Clock()
let match=createCameraMatch(camera,controls,shoulders)
let stabilize=createBodyDriver()
const state={},sat=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const mix=(name,value,speed=1)=>state[name]=T.MathUtils.lerp(state[name]??value,Number.isFinite(value)?value:0,sat(speed))
const viewport=$('viewport'),shutter=$('cam'),faceOnly=$('faceOnly')
let width=innerWidth,height=innerHeight,homeDistance=1
view.width=width;view.height=height
const fullRatio=()=>Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(width*height)))
view.ratio=fullRatio()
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
 selectShot(tabletop?poseShot:fullBody?1:i)
 const aspect=width/height,full=i===1,face=i===2
 const clean=!ui.compact&&root.classList.contains('hide')
 const small=width<=720, short=height<430
 // Keep the same framing under the mobile settings drawer.
 const toolbar=(full||tabletop||wideMotion||fullBody)&&!clean?Math.max(0,viewport.getBoundingClientRect().bottom-shutter.getBoundingClientRect().top):0
 const portrait=ui.compact&&height>width
 const chrome=ui.compact?Math.max(0,$('prefs').getBoundingClientRect().bottom-viewport.getBoundingClientRect().top):0
 const top=clean?height*.035:ui.compact?Math.max(chrome+4,height*.07):short?height*.09:small?(cam?88:66):height*.068
 const bottom=toolbar?toolbar+(short?9:20):height*.045
 const model=view.rig.frame
 let focus,span,across,cx=0,cz
 if(model){
  const {head,centre}=model
  const point=face?head:centre
  cx=point.x;cz=point.z
  span=full?model.height*1.035:face?Math.max(.26*model.height,2.2*(model.top-head.y)):.57*model.height
  focus=full?(model.top+model.bottom)/2:model.top-span*.5
  across=model.height*(full?.61:face?.24:.4)
  const fit=view.rig.camera
  if(fit){
   across=fit.across[i]
   if(full)cx=fit.fullX??cx
   if(face){
    span=fit.faceHeight
    focus=fit.faceY??model.top-span*.5+(fit.faceLift??0)
    cz=fit.faceDepth
   }
  }
 }else{
  span=full?1.965:face?.57:1.04
  focus=full?.946:1.93-span*.5
  across=full?1.19:face?.38:.635
  cz=full?0:.044
  // Keep the ears in frame when tightening the S18 portrait. Third-party
  // rigs still use their own bounds, including any hair and accessories.
  if(portrait&&!face&&!full){
   span=.75
   across=.435
   focus=1.892-span*.5
  }
 }
 let extra=0
 if(ui.hat==='santa'){
  extra=view.rig.camera?.hatExtra??(model?(model.top-model.head.y)*.68:.102)
  // The off-centre pompom reaches 19 cm from the S18 midline, before
  // perspective. Allow for the ink and a small margin on tall screens.
  if(!model&&face)across=.41
  span+=extra
  focus+=extra*.5
 }
 const usable=Math.max(height*.5,height-top-(full?bottom:0))
 let h=Math.max(span*height/usable,across/aspect)
 let cy=full?focus+(top-bottom)*.5*h/height:Math.min(focus+top*.5*h/height,focus+span*.5-h*(.5-top/height))
 // Open narrow shots enough for both paws. Keep the headroom until
 // the whole character fits, then centre it above the toolbar.
 if(wideMotion&&!face){
  const target=Math.max(h,.7*(model?.height??1.9)/aspect)
  const centre=model?(model.top+model.bottom)*.5:.946
  const y=Math.max(cy-(target-h)*(.5-top/height),centre+(top-bottom)*.5*target/height)
  cy=T.MathUtils.lerp(cy,y,wideMotion)
  h=T.MathUtils.lerp(h,target,wideMotion)
 }
 // Use the clip's envelope to reveal the feet and return to the user's
 // shot. Manual framing during playback takes priority.
 if(fullBody){
  const stature=model?.height??1.9
  // Allow a full arm span, plus room for lateral steps on broad avatars.
  const reach=Math.max(bodySpan*stature,(view.rig.camera?.across[0]??0)+.75*stature)
  const fit=Math.max((stature*1.12+extra)*height/Math.max(height*.48,height-top-bottom),reach/aspect)
  const centre=(model?(model.top+model.bottom)*.5:.946)+extra*.5
  h=T.MathUtils.lerp(h,fit,fullBody)
  cy=T.MathUtils.lerp(cy,centre+(top-bottom)*.5*fit/height,fullBody)
  cx=T.MathUtils.lerp(cx,model?.centre.x??0,fullBody)
  cz=T.MathUtils.lerp(cz,model?.centre.z??0,fullBody)
 }
 let yaw=0,pitch=0
 if(tabletop){
  // Follow the transfer of weight without moving the planted toes.
  // Keep the user's orbit and zoom relative to the new framing.
  const {lerp,smoothstep}=T.MathUtils
  const enter=smoothstep(tabletop,0,.58),lower=smoothstep(tabletop,.31,1)
  const wide=poseShot===1,close=poseShot===2
  // Frame the measured end pose. A long boot moves the ankle and
  // the face forward; ear height determines the headroom.
  const {height:stature,ear,y,z,views}=view.rig.tabletopFrame
  const whole=views[portrait?0:1]
  const extra=ui.hat==='santa'?ear*.55:0
  const size=wide?y+ear+stature*.16:close?ear*2.1:ear*2.9+stature*.06
  const extent=wide?whole.width:close?ear*1.86:ear*2.91
  const fit=Math.max((size+extra)*height/Math.max(height*.48,height-top-(wide?bottom:0)),extent/aspect)
  const centreY=wide?(y+ear)*.47:close?y+.21*ear:y-.26*ear
  const targetY=centreY+extra*.5+(top-(wide?bottom:0))*.5*fit/height
  const centreZ=wide?whole.z:close?z+ear*.21:z-ear*.54
  const standH=Math.max(stature*1.07*height/Math.max(height*.48,height-top-bottom),whole.width/aspect)
  h=lerp(lerp(h,standH,enter),fit,lower)
  cx=lerp(cx,wide?whole.x:0,enter)
  cy=lerp(lerp(cy,stature*.5+(top-bottom)*.5*standH/height,enter),targetY,lower)
  cz=lerp(cz,centreZ,smoothstep(tabletop,.13,1))
  yaw=(close?0:wide?whole.yaw:.48)*enter
  pitch=(close?.05:portrait?.19:.15)*lower
 }
 const distance=h/(2*Math.tan(camera.fov*Math.PI/360))
 controls.minDistance=distance/4
 controls.maxDistance=distance*2
 if(preserve){
  const delta=camera.position.clone().sub(controls.target).multiplyScalar(distance/homeDistance)
  if(yaw!==preserve.yaw||pitch!==preserve.pitch){
   const orbit=new T.Spherical().setFromVector3(delta)
   orbit.theta+=yaw-preserve.yaw
   orbit.phi+=preserve.pitch-pitch
   delta.setFromSpherical(orbit.makeSafe())
  }
  controls.target.x+=cx-preserve.cx
  controls.target.z+=cz-preserve.cz
  controls.target.y+=cy-preserve.cy
  camera.position.copy(controls.target).add(delta)
  controls.update()
 }else setview(yaw*180/Math.PI,cy,h,'stand',pitch,cx,cz,false)
 homeDistance=distance
 previousFrame={cx,cy,cz,yaw,pitch}
 zoomLabel()
}
let previousFrame
ui.refit=refreshFraming
function resize(){
 if(!viewport.clientWidth||!viewport.clientHeight)return
 width=viewport.clientWidth;height=viewport.clientHeight
 view.width=width;view.height=height
 camera.aspect=width/height
 camera.updateProjectionMatrix()
 refreshFraming()
}
function refreshFraming(){
 if(controls.enabled&&!signal.aborted)framing(shot,previousFrame)
}
const observer=new ResizeObserver(resize)
observer.observe(viewport)
observer.observe(shutter)
signal.addEventListener('abort',()=>{
 observer.disconnect()
 controls.removeEventListener('change',zoomLabel)
},{once:true})
function updateMatch(reset=false){
 if(tabletop||!cam||!$('match').checked||root.classList.contains('hide')||!body||!bodyFresh(performance.now(),bt))return false
 const ok=match.sample(body,bt,+$('lens').value,reset)
 if(ok)selectShot(-1)
 root.querySelector('.zoom').hidden=ok||!controls.enabled
 return ok
}
function setMatch(enabled){
 $('match').checked=enabled
 $('lensPanel').hidden=!enabled
 ui.tracking.update()
 if(!enabled){
  match.clear()
  root.querySelector('.zoom').hidden=false
 }
 else if(tabletop)msg('起身后恢复镜头匹配',2100)
 else if(!updateMatch(true))msg('匹配镜头需要开启摄像头并露出双肩',2100)
}
$('match').onchange=()=>{
 setMatch($('match').checked)
 if(!$('match').checked)framing()
}
$('lens').addEventListener('input',()=>updateMatch(true),{signal})
ui.frame=number=>{
 setMatch(false)
 if(fullBody){manualShot=true;fullBody=0}
 if(tabletop){poseShot=number;framing()}
 else framing(number)
}
ui.background=bg=>{view.shadow=bg!=='green'}
ui.background(root.querySelector('[data-bg].selected').dataset.bg)
signal.addEventListener('abort',()=>{ui.frame=ui.background=null},{once:true})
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
ui.calibrate=()=>{
 if(!cam)return
 if(!face||!faceFresh(performance.now())){msg('请面向镜头，让双眼和嘴巴清晰入镜',2250);return}
 if(Math.max(face.l,face.r)>.55){msg('请睁开双眼后再校准',1900);return}
 const b=bodyFresh(performance.now(),bt)&&!body?.held?body:null
 if($('match').checked&&(!b||!updateMatch(true))){
  msg('请露出双肩，保持身体直立后再校准',2250);return
 }
 if(glr.active){
  if(face.jaw>.43||face.tongueOut>.1){msg('请收回舌头、轻闭嘴巴后校准',2000);return}
  const calibrated=glr.calibrate()
  if(!calibrated){msg('请正对镜头，保持双眼清晰后重试',2000);return}
  face=calibrated
 }
 base={...face,joints:torsoBaseline(b),sy:b?.yaw??0,sl:b?.lean??0,sp:b?.hip?b.pitch:0,levelGaze:!b?.hip}
 ui.tracking.success()
}
$('zero').onclick=()=>{setMatch(false);framing();if(cam)msg('已重置镜头',1250)}
function resetBody(){
 if(cam&&!faceOnly.checked)ui.tracking.reset()
 stabilize=createBodyDriver()
 body=null;arms={};bt=lastPose=0
 // Leave face calibration intact across changes of the body coordinate frame.
 base={...base,joints:undefined,sy:0,sl:0,sp:0,levelGaze:false}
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
 body=stabilize(sample,captured,base.sp??0,base.joints)
 bt=now
 updateMatch()
 for(const side of ['left','right']){
  if(sample[side])arms[side]={pose:sample[side],time:now}
 }
}
// Bind only after the first real frame. A session can already own a live
// stream and initialized workers when the renderer gets here.
const driver={
 start(source){
  worker=source
  cam=true
  budget.reset(performance.now())
  lowered=true
  refreshFraming()
 },
 stop(){
  if(!signal.aborted){
   budget.reset(performance.now())
   view.ratio=budget.ratio(width,height,devicePixelRatio)
   lowered=false
  }
  const wasMatched=!controls.enabled
  cam=false;busy=false;worker=null
  match.clear()
  root.querySelector('.zoom').hidden=false
  if(!signal.aborted){
   if(wasMatched)framing()
   else refreshFraming()
  }
  face=body=null;base={};arms={};lastCapture=-1;ft=bt=lastPose=0;prevResult=0;delay=150
  $('fps').textContent=''
 },
 result(time){
  busy=false
  if(prevResult)delay=delay*.64+.36*Math.min(2200,time-prevResult)
  prevResult=time
 },
 wrists:now=>body&&bodyFresh(now,bt)?body.wrists:undefined,
 body:applyBody,resetBody,
 face(sample){
  if(sample){budget.tracked();face=sample;ft=glr.active?performance.now():prevResult}
  else if(glr.active){face=null;ft=0}
 },
 resetFace(){
  face=null;ft=0
  if(cam)ui.tracking.reset()
  const {sy,sl,sp,levelGaze,joints}=base
  base={sy,sl,sp,levelGaze,joints}
 }
}
let frameId,pendingDraw=false
signal.addEventListener('abort',()=>cancelAnimationFrame(frameId),{once:true})
view.onDeviceLost=()=>{
 if(signal.aborted)return
 cancelAnimationFrame(frameId)
 capture.disable('WebGPU 设备已断开，请重新进入动捕')
}
// One pose in flight, even when the GPU is also busy with inference.
async function present(motion){
 pendingDraw=true
 const owner=worker
 try{
  gestures.apply(motion,cam?null:ui.baseMotion,shot===2)
  const nextWide=motion.wide??0
  if(!motion.fullBody)manualShot=false
  const nextFull=manualShot?0:(motion.fullBody??0)
  if(wideMotion!==nextWide||fullBody!==nextFull){
   wideMotion=nextWide
   fullBody=nextFull
   bodySpan=motion.span??1
   refreshFraming()
  }
  const next=motion.tabletop??0
  if(tabletop!==next){
   if(!tabletop){
    poseShot=1
    if(!controls.enabled){
     match.clear()
     root.querySelector('.zoom').hidden=false
     framing()
    }
   }
   tabletop=next
   framing(shot,previousFrame)
   if(!tabletop)updateMatch(true)
  }
  await view.render(motion)
  if(owner&&owner===worker)budget.rendered()
 }catch(error){
  if(!signal.aborted){
   console.error('Preview render failed',error)
   view.onDeviceLost()
  }
 }finally{pendingDraw=false}
}
async function consume(now){
 if(busy||now-stamp<20||lastCapture===video.currentTime||video.readyState<2)return
 const requestDue=budget.request(now,glr.available)
 const poseDue=requestDue.poseDue&&!faceOnly.checked,faceDue=requestDue.faceDue
 if(!poseDue&&!faceDue)return
 lastCapture=video.currentTime;stamp=now;busy=true
 const source=worker
 try{const frame=await createImageBitmap(video)
 if(source!==worker||!cam){frame.close();return}
 const transfer=[frame]
 const request=faceDue?glr.request(transfer):{}
 worker.postMessage({frame,time:Math.round(now),poseDue,replacement:poseDue?hmr.takePose(transfer):null,refine:hmr.needsFrame,...request},transfer)
 }catch(e){if(source===worker)capture.fail(e)}
}
const drive=createFaceDriver()
let elapsed=0,lastDraw=0,paintControls=false
// Give the dock and inspector their next paint before submitting another
// idle demo frame. Live capture, the first frame and orbit stay independent.
root.addEventListener('click',event=>{
 if(!cam&&lastDraw&&event.target.closest('button'))paintControls=true
},{signal})
function draw(){
 // Leave the last frame in place for the library transition.
 if(root.inert)return
 const now=performance.now()
 if(cam&&now-lastDraw<hmr.frameInterval(now)){
  frameId=requestAnimationFrame(draw)
  return
 }
 const delta=clock.getDelta(),dt=Math.min(.09,delta)
 const demo=!cam&&ui.baseMotion==='demo'
 // Restore the fine surface detail for paused inspection, even if a
 // slow frame during the demo reduced the live rendering resolution.
 const animated=demo||!!root.dataset.gesture
 if(!animated&&!cam&&lowered){
   view.ratio=fullRatio()
   lowered=false
 }
 if(animated&&!cam&&average>.068 && !lowered && elapsed>.48){
   lowered=true
   view.ratio=Math.max(.52,Math.min(1,Math.sqrt(445000/(width*height))))
 }
 if(cam){liveStats(now);consume(now);hands.capture(video,now)}
 elapsed+=dt
 const ease=Number($('ease').value),sm=1-Math.exp(-dt/(.028+.19*ease))
 // A long GPU frame can span the entire dropout grace period.
 // Present each new result at least once, then expire stale samples.
 const f=cam&&face&&(ft>lastDraw||faceFresh(now))?face:null
 const b=cam&&body&&(bt>lastDraw||bodyFresh(now,bt))?body:null
 if(cam)ui.tracking.sample(!!f,!!b&&!b.held)
 const {rig}=view
 // Avoid forcing the S18 jaw clearance on imported avatars without a tongue.
 const input=f?.tongueOut&&!rig.hasTongue?{...f,tongueOut:0}:f
 const head=drive(input,base,dt,ease,Number($('gain').value))
 // A nose moving across the image does not imply a shoulder tilt.
 // If tracking is lost, release to neutral instead of changing drivers.
 const torsoEase=cam&&!b?1-Math.exp(-dt/.38):sm
 const lean=mix('lean',b?sat(b.lean-(base.sl??0),-.5,.5):0,torsoEase)
 const yaw=b?b.yaw-(base.sy??0):0
 // Take the short path through the rear profile, including on reacquisition.
 const from=state.sy??0
 const sy=state.sy=wrap(from+wrap(yaw-from)*torsoEase)
 const joints=torsoPose(b,base.joints,mix,torsoEase)
 const sp=mix('sp',b?sat(b.pitch-(base.sp??0),-.45,.5):0,torsoEase)
 const follow=mix('follow',(!f&&b) ? 1 : 0,sm)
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
 const armPose=[]
 for(const [side,s] of [['left',1],['right',-1]]){
  // Ignore one or two dropped arm detections before relaxing the hand.
  const last=arms[side]
  const fresh=b&&$('arms').checked&&last&&(last.time>lastDraw||bodyFresh(now,last.time))
  const a=fresh?trackedArm(last.pose,rig.calibrated):null
  const down=mix('down'+side,a?a.swing:relaxedArm.swing,sm)
  const forward=mix('fwd'+side,a?a.lift:relaxedArm.lift,sm)
  const bend=mix('bend'+side,a?a.flex:relaxedArm.flex,sm)
  const up=mix('up'+side,a?a.up:0,sm)
  const rest=mix('rest'+side,a?0:1,sm)
  const turn=mix('turn'+side,a?.turn??0,sm)
  armPose.push({side,s,down,forward,bend,plane:0,up,wave:0,rest,turn,tracked:!!a})
 }
 if(cam){$('mt').value=head.tongueOut;$('mm').value=head.jaw;$('mb').value=Math.max(head.left,head.right);$('ms').value=b?sat(Math.abs(lean)*2+Math.abs(sy)):0}
 if(!root.classList.contains('hide')&&!match.draw(dt,base))controls.update()
 const defer=paintControls&&!cam
 paintControls=false
 if(!defer&&!pendingDraw&&!view.switching){
  // Measure the renderer's pacing, not the independent UI refresh rate.
  const interval=lastDraw?(now-lastDraw)/1000:dt
  if(interval>0&&interval<2.5)average=average*.89+interval*.11
  const step=Math.min(.09,interval)
  lastDraw=now
  present({head,lean,sy,sp,follow,joints,legs,arms:armPose,hands:hands.take(),now,dt:step,ease})
 }
 frameId=requestAnimationFrame(draw)
}
// Let queued UI events run between binding controls and the first layout
// measurement. The user's shot or panel size may have changed in between.
await yieldPreview(signal)
if(viewport.clientWidth)resize()
else framing()
if(!view.webgpu){
 $('handStatus').textContent='跟踪需要 WebGPU'
 capture.disable()
 $('hands').disabled=true
 $('faceOnly').disabled=true
 $('faceModel').disabled=true
 $('faceStatus').textContent='跟踪需要 WebGPU'
 $('bodyModel').disabled=true
 $('bodyStatus').textContent='跟踪需要 WebGPU'
 msg('当前为 WebGL 预览，摄像头动捕需要 WebGPU',Infinity)
}
draw()
function changed(){
 gestures.reset()
 tabletop=wideMotion=fullBody=0
 manualShot=false
 match.clear()
 match=createCameraMatch(camera,controls,shoulders)
 framing()
 if($('match').checked)updateMatch(true)
}
return {changed,driver}
}
