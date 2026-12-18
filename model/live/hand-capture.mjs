import {createHandDriver} from './hand-motion.mjs'

// The optional tracker borrows the session's WebGPU module URL. It
// owns a different worker and has at most one video frame in flight.
export function handCapture($,bone,readTracking,getWrists){
 const toggle=$('hands'),status=$('handStatus'),line=$('handLine')
 const idle=status.textContent
 let resources,session,source,driver,ready=false,pending=false,lastTime=0,lastFrame=-1
 function showCount(count){
  $('hd').classList.toggle('ok',count>0)
  $('handCount').textContent=count?count+' 只手':'未入镜'
 }
 function release(){
  session?.abort()
  session=null
  source?.terminate()
  source=null
  ready=pending=false
  lastTime=0;lastFrame=-1
  line.hidden=true
  status.textContent=toggle.checked?'等待摄像头就绪':idle
 }
 function fail(error){
  console.warn('Hand tracking unavailable',error)
  toggle.checked=false
  release()
  status.textContent='双手识别不可用，重新勾选可重试'
 }
 async function sync(){
  release()
  if(!toggle.checked||!resources)return
  session=new AbortController()
  const {signal}=session
  status.textContent='正在加载双手识别…'
  try{
   const {hand,detector}=await readTracking(signal,'hands')
   if(signal.aborted)return
   const url=URL.createObjectURL(new Blob([detector],{type:'text/javascript'}))
   signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true})
   source=new Worker(url)
   source.onerror=e=>{if(!signal.aborted)fail(e)}
   source.onmessage=({data})=>{
    if(signal.aborted)return
    if(data.error){fail(data.error);return}
    if(data.ready){
     driver??=createHandDriver(bone)
     ready=true
     showCount(0)
     line.hidden=false
     status.textContent='WebGPU 已就绪 · 手腕和手指完整入镜效果更好'
     return
    }
    pending=false
    const now=performance.now()
    driver.sample(data.items,data.aspect,getWrists(now),now)
    showCount(data.items.length)
   }
   source.postMessage({init:{...resources,hand}},[hand])
  }catch(e){if(!signal.aborted)fail(e)}
 }
 async function capture(video,now){
  if(!ready||pending||now-lastTime<55||lastFrame===video.currentTime||video.readyState<2)return
  lastTime=now;lastFrame=video.currentTime;pending=true
  const dest=source
  try{
   const frame=await createImageBitmap(video)
   if(dest===source)dest.postMessage({frame,time:Math.round(now)},[frame])
   else frame.close()
  }catch(e){if(dest===source)fail(e)}
 }
 toggle.onchange=sync
 return {
  start({vision}){resources={vision};sync()},
  stop(){release();resources=null;driver?.reset()},
  capture,
  drive(...args){return driver?.drive(...args,ready)}
 }
}
