import {createCameraSession} from './camera-session.mjs'
import {bindStage} from './stage-ui.mjs'

// Bind the interface once. Only the renderer is replaced on preview retry.
// A failed renderer must not cancel a file the user is saving.
export function startStudio(root,{loadAvatar,loadRenderer,readTracking,signal,onReady}){
 const $=id=>root.querySelector('#'+id)
 const ui=bindStage(root,$,signal)
 ui.loadBreed=(key,progress)=>loadAvatar(signal,progress,key)
 const capture=createCameraSession(root,$,ui,readTracking,signal)
 const save=$('downloadVRM'),note=$('downloadStatus'),retry=$('liveRetry')
 const label=$('loadLabel'),progress=$('loadProgress')
 const transfer=new AbortController()
 let model,blob,preview,failed=false,percent=0,frame=0
 signal.addEventListener('abort',()=>{
  cancelAnimationFrame(frame)
  preview?.abort()
  if(!save.disabled)transfer.abort()
 },{once:true})

 function avatar(){
  if(!model){
   percent=0
   model=loadAvatar(transfer.signal,(n,hit)=>{
    percent=n
    if(frame||signal.aborted)return
    frame=requestAnimationFrame(()=>{
     frame=0
     if(save.disabled)note.textContent='正在准备下载 · '+percent+'%'
     if(failed||signal.aborted)return
     progress.value=percent
     progress.hidden=false
     label.textContent=(hit?'正在读取角色缓存':'正在加载角色')+' · '+percent+'%'
    })
   }).finally(()=>{cancelAnimationFrame(frame);frame=0}).then(data=>{
    blob=data
    if(!failed&&!signal.aborted){
     label.textContent='正在初始化预览…'
     progress.hidden=true
    }
    return data
   },error=>{
    model=undefined
    throw error
   })
  }
  return model
 }

 save.onclick=async()=>{
  save.disabled=true
  note.textContent=blob?'':'正在准备下载 · '+percent+'%'
  try{
   const selected=ui.selectedFile
   const data=selected?.data??blob??await avatar()
   const link=document.createElement('a')
   link.href=URL.createObjectURL(data)
   link.download=selected?.filename??'S18-Live-1.0.vrm'
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   note.textContent=''
  }catch{
   note.textContent='下载失败，请检查网络后重试。'
  }finally{
   save.disabled=false
  }
 }

 async function start(){
  const attempt=new AbortController()
  preview=attempt
  failed=false
  root.dataset.phase='loading'
  capture.enable()
  retry.hidden=progress.hidden=true
  $('engineName').textContent='准备中'
  label.textContent=blob?'正在初始化预览…':'正在加载角色…'
  try{
   // Download and initialize the independent renderer in parallel. Observe
   // both promises immediately so either failure can unlock the retry UI.
   const data=avatar()
   const [view]=await Promise.all([loadRenderer().then(module=>{
    attempt.signal.throwIfAborted()
    return module.mountLive(root,data,capture,attempt.signal,ui)
   }),data])
   signal.throwIfAborted()
   root.dataset.phase='ready'
   $('loading').hidden=true
   ui.motionLabel()
   for(const button of root.querySelectorAll('[data-breed]'))button.disabled=false
   $('importVRM').disabled=$('clean').disabled=false
   onReady?.(view)
  }catch(error){
   if(signal.aborted)return
   failed=true
   attempt.abort()
   root.dataset.phase='error'
   $('engineName').textContent='预览不可用'
   capture.disable()
   progress.hidden=true
   label.textContent=model?'预览启动失败，仍可下载 VRM':'角色加载失败，请检查网络后重试'
   retry.hidden=false
   console.warn('Motion preview failed',error)
  }
 }
 retry.onclick=start
 start()
}
