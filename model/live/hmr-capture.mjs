// Camera and model changes are independent. The current Pose model continues feeding the rig
// until the first valid fit. Keep a single HMR inference in flight.
export function createHmrCapture(root,$,readTracking,apply,reset,msg){
 const mode=$('bodyModel'),status=$('bodyStatus')
 let started=false,session,worker,ready,pending,active,timeout,misses=0,submitted=0
 let pose='lite',loading,replacement,switching=false,paused=false
 const label=()=>pose==='full'?'Pose Full':'Pose Lite'
 const show=text=>{if(status.textContent!==text)status.textContent=text}
 function source(name){
  if((root.dataset.bodyModel??null)!==name){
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
  misses=0
  loading?.abort()
  loading=replacement=null
  source(started&&!paused?pose:null)
  $('hmrInfo').hidden=mode.value!=='hmr'
  show('')
 }
 function failed(error){
  console.warn('InstantHMR unavailable',error)
  mode.value=pose
  release()
  const text='InstantHMR 加载或推理失败，已恢复 '+label()
  msg(text,3800)
  show('已用 '+label()+' · 检查网络与 WebGPU 后可重试')
 }
 function waitForModel(){
  clearTimeout(timeout)
  timeout=setTimeout(()=>failed(Error('InstantHMR timeout')),190000)
 }
 async function sync(){
  release()
  if(!started||paused)return
  if(!pose||mode.value!=='hmr'){
   // At most one swap in flight. If the selection changes mid-frame,
   // reconcile it with the worker acknowledgement before loading again.
   const name=mode.value==='hmr'?'lite':mode.value
   if(name===pose||switching)return
   loading=new AbortController()
   const {signal}=loading
   show(pose?'正在切换 · '+label()+' 跟踪中':'正在加载身体追踪…')
   try{
    const files=await readTracking(signal,name)
    if(!signal.aborted)replacement={name,graph:files[name]}
   }catch{
    if(signal.aborted)return
    if(!pose){
     const only=$('faceOnly')
     only.checked=true
     only.dispatchEvent(new Event('change'))
     msg('身体追踪加载失败，已恢复仅面部追踪',3500)
     return
    }
    mode.value=pose
    show('切换失败 · 继续使用 '+label())
   }
   return
  }
  session=new AbortController()
  const {signal}=session
  show('正在加载 InstantHMR · '+label()+' 继续跟踪')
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
    if(data.status){waitForModel();show(data.status+' · '+label()+' 跟踪中');return}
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
      source(pose)
      show('暂用 '+label()+' · 请正对镜头并露出双肩')
     }
     return
    }
    misses=0
    if(!active){
     source('hmr')
     active=true
     msg('InstantHMR 已启用 · 请正视镜头重新校准',3000)
    }
    show('')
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
  if(!active)show('正在拟合身体 · '+label()+' 跟踪中')
  waitForModel()
  try{
   worker.postMessage({frame,points,time,lens:+$('lens').value},[frame])
  }catch(e){frame.close();failed(e)}
 }
 mode.onchange=sync
 $('hmrInfo').hidden=mode.value!=='hmr'
 show('')
 return {
  start(initial=mode.value==='full'?'full':'lite',off=false){pose=initial;started=true;paused=off;sync()},
  pause(off){paused=off;sync()},
  takePose(transfer){
   if(!replacement)return
   const next=replacement
   switching=true
   replacement=null
   transfer.push(next.graph)
   return next
  },
  stop(){started=switching=false;release()},
  get needsFrame(){return !!ready&&!pending},
  get active(){return active},
  // Only ease GPU pressure if an actual fit runs long. On a saturated
  // adapter a stream of new camera frames and renders can starve the fit.
  frameInterval(now){
   if(!pending)return 0
   const wait=now-submitted
   if(wait<150)return 0
   if(wait>2000)show('设备较慢 · 可切回 '+label())
   return Math.min(1800,wait*.15)
  },
  get pending(){return pending},
  sample(data,now){
   if(data.poseModel){
    switching=false
    const cold=!pose
    pose=data.poseModel
    if(!paused&&!active)source(pose)
    if(!paused&&cold&&mode.value==='hmr')sync()
    else if(!paused&&mode.value!=='hmr'){
     if(mode.value!==pose)sync()
     else {show('');msg(label()+' 已启用 · 请重新校准',2400)}
    }
   }
   if(paused){data.frame?.close();return}
   submit(data)
   if(!active||data.b===null)apply(data.b,data.time,now)
  }
 }
}
