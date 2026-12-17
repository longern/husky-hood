import * as T from 'three'

import {poseArm} from './elbow.js'

export function bindMotion(root, view, readTracking, signal) {
const {renderer,scene,camera,controls,ground,vrm,bone,expr,setview}=view
const $=id=>root.querySelector('#'+id)
let shot=0,demo=true,cam=false,stream,worker,hot=false,busy=false,stamp=0,face=null,body=null,ft=0,bt=0,base={},lastCapture=-1,lastMessage=0,frameStart=0,count=0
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
function calibrate(){
 if(!face||performance.now()-ft>Math.max(650,delay*3.8)){msg('请面向镜头，让双眼和嘴巴清晰入镜',2250);return}
 base={...face,sy:body?.yaw||0,sl:body?.lean||0,sp:body?.pitch||0}
 msg('已校准 · 试试眨眼、张嘴和转肩',2300)
}
$('zero').onclick=()=>{framing();if(cam)msg('已重置镜头',1250)}
$('motion').onclick=()=>{
 if(cam){calibrate();return}
 demo=!demo;$('motion').textContent=demo?'暂停演示':'动作演示'
 msg(demo?'自动演示 · 摄像头未开启':'静态查看 · 拖动旋转角色',80)
}
let session
function stop(text){
 session?.abort()
 session=null
 cam=false;hot=false;busy=false;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;stream=null;worker?.terminate();worker=null
 face=body=null;base={};lastCapture=-1;ft=bt=0;count=0;prevResult=0;delay=150;demo=true
 $('readout').hidden=true;$('cam').classList.remove('on');$('cam').disabled=false;$('cam').querySelector('span').textContent='开启摄像头'
 $('motion').textContent='暂停演示';$('zero').textContent='回正';$('mode').querySelector('i').classList.remove('active')
 msg(text||'自动演示 · 摄像头未开启',2600)
}
function fail(e){
 console.error(e)
 const tips={NotAllowedError:'没有摄像头权限，请在浏览器设置中允许访问',NotFoundError:'没有检测到摄像头',NotReadableError:'摄像头正在被占用，请关闭其他使用它的软件'}
 stop(tips[e.name]||'跟踪未能启动，请检查网络或用新版 Chrome、Edge 重试')
}
async function start(){
 if(session){stop();return}
 session=new AbortController()
 const cameraSignal=session.signal
 $('cam').disabled=true;msg('等待摄像头授权 · 仅在本机处理',2500)
 try{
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
  const init={face:files.face,pose:files.pose,vision:objectURL('vision'),
   loader:objectURL('loader'),binary:objectURL('binary','application/wasm')}
  worker=new Worker(objectURL('track'))
  worker.onerror=e=>{if(!cameraSignal.aborted)fail(e)}
  worker.onmessage=e=>{
   if(cameraSignal.aborted)return
   const {ready,f,b,error}=e.data
   if(error){fail(Error(error));return}
   if(ready){hot=true;frameStart=performance.now();msg('正视镜头，露出双肩，放松嘴巴后点校准',3000);return}
   busy=false;const time=performance.now()
   if(prevResult)delay=delay*.64+.36*Math.min(2200,time-prevResult)
   prevResult=time
   if(f){face=f;ft=time}
   if(b){body=b;bt=time}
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
let frameId
signal.addEventListener('abort',()=>{cancelAnimationFrame(frameId);stop()},{once:true})
async function consume(now){
 if(busy||!hot||now-stamp<30||lastCapture===video.currentTime||video.readyState<2)return
 lastCapture=video.currentTime;stamp=now;busy=true
 const source=worker
 try{const frame=await createImageBitmap(video)
 if(source===worker&&cam)worker.postMessage({frame,time:Math.round(now)},[frame]);else frame.close()
 }catch(e){if(source===worker)fail(e)}
}
let elapsed=0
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
 if(cam)consume(now)
 elapsed+=dt
 const t=elapsed,sm=1-Math.exp(-dt/(.028+.19*Number($('ease').value)))
 const f=cam&&face&&now-ft<Math.max(510,delay*3.35)?face:null,b=cam&&body&&now-bt<Math.max(580,delay*3.65)?body:null
 if(cam&&hot){
  active($('fd'),!!f);active($('bd'),!!b)
  msg(f?(b?'跟踪中 · 面部与躯干':'面部跟踪中 · 退后一些让双肩入镜'):(b?'躯干跟踪中 · 请正视镜头':'寻找面部与双肩…'))
 }
 vrm.humanoid.resetNormalizedPose();vrm.expressionManager.resetValues()
 const value=(k,home=0)=>f?f[k]-(base[k]??home):0
 const lean=mix('lean',b?b.lean-(base.sl||0):f?-value('x',.5)*.68:demo?.038*Math.sin(t*.78):0,sm)
 const sy=mix('sy',b?b.yaw-(base.sy||0):demo?.13*Math.sin(t*.8):0,sm)
 const sp=mix('sp',b?b.pitch-(base.sp??.11):0,sm)
 const yaw=mix('yaw',f?sat(-value('yaw'),-.96,.96):demo?.32*Math.sin(t*1.15):0,sm)
 const pitch=mix('pitch',f?sat(value('pitch',.04),-.49,.54):demo?.063*Math.sin(t*1.61):0,sm)
 const roll=mix('roll',f?sat(-value('roll'),-.6,.6):demo?.075*Math.sin(t*.82):0,sm)
 for(const [n,w] of [['spine',.32],['chest',.38],['upperChest',.3]])bone(n).rotation.set(sp*w,sy*w,lean*w,'YXZ')
 for(const [n,w] of [['neck',.25],['head',.75]])bone(n).rotation.set((pitch-sp*.73)*w,(yaw-sy*.75)*w,(roll-lean*.86)*w,'YXZ')
 const wave=demo&&shot!==2?sat((Math.sin(.85*t+.2)-.39)*2.48):0
 for(const [side,s] of [['left',1],['right',-1]]){
  const a=b&&$('arms').checked?b[side]:null,go=s===1?wave:0
  const down=mix('down'+side,a?sat(a.swing,-1.3,1.36):1.242-go*.61,sm)
  const forward=mix('fwd'+side,a?a.lift:.04+go*.25,sm)
  const bend=mix('bend'+side,a?a.flex:.141+go*1.769,sm)
  const up=mix('up'+side,a?a.up:go,sm)
  const plane=mix('plane'+side,a?a.up:.55+.45*go,sm)
  bone(side+'Shoulder').rotation.z=-s*.075
  poseArm(bone,side,s,down,forward,bend,plane,up,go*.28*Math.sin(6*t))
  for(const fn of ['Index','Middle','Ring','Little'])for(const part of ['Proximal','Intermediate','Distal'])bone(side+fn+part).rotation.z=-s*(.19-.155*up)
 }
 const beat=demo?Math.pow(Math.max(0,Math.cos((t-1.7)*1.96)),110):0
 const wink=(k)=>sat((value(k,.105)-.05)*1.74)
 const le=mix('leftEye',f?wink('r'):beat,Math.min(1,sm*2.7)),ri=mix('rightEye',f?wink('l'):beat,Math.min(1,sm*2.7))
 expr('blinkLeft',le);expr('blinkRight',ri)
 const gx=mix('gx',f?value('gx'):demo?.4*Math.sin(t*1.81):0,sm),gy=mix('gy',f?value('gy'):demo?.17*Math.sin(t*1.9):0,sm)
 for(const [d,amt] of [['Left',gx],['Right',-gx],['Up',gy],['Down',-gy]])expr('look'+d,sat(amt)*(1-Math.max(le,ri)))
 const jaw=mix('mouth',f?sat((f.jaw-Math.min(.17,base.jaw||.019))*Number($('gain').value)):demo?.54*sat(Math.sin(t*6.8)+.3*Math.sin(t*13))*sat(1.4*Math.cos(t*1.2)):0,Math.min(1,sm*1.84))
 const round=mix('round',f?sat(f.round*1.4):0,sm)
 const smile=mix('smile',f?sat((f.wide-(base.wide||0))*.9):demo?.32+.3*wave:0,sm)
 const wide=mix('wide',f?sat(f.stretch+f.wide*.45):0,sm)*(1-round)
 expr('aa',jaw*(1-round-wide));expr('oh',jaw*round);expr('ou',round*(1-jaw)*.68)
 expr('ee',wide*jaw);expr('ih',wide*(1-jaw)*.42);expr('happy',smile*.78)
 expr('angry',mix('angry',f?sat(value('angry',.15))*.6:0,sm))
 expr('surprised',mix('brow',f?sat(value('brow'))*.5*jaw:0,sm))
 if(cam){$('mm').value=jaw;$('mb').value=Math.max(le,ri);$('ms').value=b?sat(Math.abs(lean)*2+Math.abs(sy)):0}
 vrm.update(dt)
 controls.update()
 renderer.render(scene,camera)
 frameId=requestAnimationFrame(draw)
}
framing()
draw()

}
