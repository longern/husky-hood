// Camera and model changes are independent. Lite continues feeding the rig
// until the first valid fit. Keep a single HMR inference in flight.
export function createHmrCapture(root,$,readTracking,apply,reset,msg){
 const mode=$('bodyModel'),status=$('bodyStatus')
 let started=false,session,worker,ready,pending,active,timeout,lastFit=0,misses=0,submitted=0
 const hint=()=>mode.value==='hmr'?'开启摄像头后加载':'33 个关键点'
 const show=text=>{if(status.textContent!==text)status.textContent=text}
 function source(name){
  if(root.dataset.bodyModel!==name){
   if(name)root.dataset.bodyModel=name
   else delete root.dataset.bodyModel
   reset()
  }
 }
 function release(){
  clearTimeout(timeout)
  session?.abort()
  worker?.terminate()
  worker=session=null
  ready=pending=active=false
  lastFit=misses=0
  source(started?'lite':null)
  $('hmrInfo').hidden=mode.value!=='hmr'
  show(hint())
 }
 function failed(error){
  console.warn('InstantHMR unavailable',error)
  mode.value='lite'
  release()
  const text='InstantHMR 加载或推理失败，已恢复原版'
  msg(text,3800)
  show('已用原版 · 检查网络与 WebGPU 后可重试')
 }
 function waitForModel(){
  clearTimeout(timeout)
  timeout=setTimeout(()=>failed(Error('InstantHMR timeout')),190000)
 }
 async function sync(){
  release()
  if(!started||mode.value!=='hmr')return
  session=new AbortController()
  const {signal}=session
  show('正在加载 InstantHMR · 原版继续跟踪')
  waitForModel()
  try{
   const {hmr}=await readTracking(signal,'hmr')
   if(signal.aborted)return
   const url=URL.createObjectURL(new Blob([hmr],{type:'text/javascript'}))
   signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
   worker=new Worker(url,{type:'module',name:'InstantHMR'})
   worker.onerror=e=>{if(!signal.aborted)failed(e.message)}
   worker.onmessage=({data})=>{
    if(signal.aborted)return
    if(data.error){failed(data.error);return}
    if(data.status){waitForModel();show(data.status+' · 原版跟踪中');return}
    clearTimeout(timeout)
    if(data.ready){
     ready=data.ready
     show('WebGPU 已就绪 · 请露出双肩')
     return
    }
    pending=false
    const now=performance.now()
    if(!data.b){
     if(++misses>=3){
      active=false
      source('lite')
      show('暂用原版 · 请正对镜头并露出双肩')
     }
     return
    }
    misses=0
    if(!active){
     source('hmr')
     active=true
     msg('InstantHMR 已启用 · 请正视镜头重新校准',3000)
    }
    const hz=lastFit?Math.round(1000/(now-lastFit)):0
    lastFit=now
    show('70 点 · WebGPU '+ready+(hz?' · 身体 '+hz+' fps':''))
    apply(data.b,data.time,now)
   }
   worker.postMessage({init:true})
  }catch(e){if(!signal.aborted)failed(e)}
 }
 function submit({frame,points,time}){
  if(!frame)return
  if(!ready||pending){frame.close();return}
  pending=true
  submitted=performance.now()
  if(!active)show('正在拟合身体 · 原版跟踪中')
  waitForModel()
  try{
   worker.postMessage({frame,points,time,lens:+$('lens').value},[frame])
  }catch(e){frame.close();failed(e)}
 }
 mode.onchange=()=>{
  if(started)msg(mode.value==='lite'?'已切回 Pose Lite · 原版跟踪':'正在准备 InstantHMR · 原版继续跟踪',2000)
  return sync()
 }
 $('hmrInfo').hidden=mode.value!=='hmr'
 show(hint())
 return {
  start(){started=true;sync()},
  stop(){started=false;release()},
  get needsFrame(){return !!ready&&!pending},
  get active(){return active},
  // Only ease GPU pressure if an actual fit runs long. On a saturated
  // adapter a stream of new camera frames and renders can starve the fit.
  frameInterval(now){
   if(!pending)return 0
   const wait=now-submitted
   if(wait<150)return 0
   if(wait>2000)show('设备较慢 · 可切回 Pose Lite')
   return Math.min(1800,wait*.15)
  },
  get pending(){return pending},
  sample(data,now){
   submit(data)
   if(!active||data.b===null)apply(data.b,data.time,now)
  }
 }
}
