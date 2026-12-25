import {createCameraSession} from './camera-session.mjs'
import {loadRing} from './load-ring.mjs'
import {bindStage} from './stage-ui.mjs'

// Bind the interface once. Only the renderer is replaced on preview retry.
// A failed renderer must not cancel a file the user is saving.
export function startStudio(root,{loadAvatar,loadRenderer,readTracking,signal,onReady}){
 const $=id=>root.querySelector('#'+id)
 const ui=bindStage(root,$,signal)
 ui.loadBreed=(key,progress)=>loadAvatar(signal,progress,key)
 const picker=root.querySelectorAll('#avatarControls [data-breed],#importVRM')
 ui.switchRings=new Map(Array.from(picker,button=>[button,loadRing(button,signal,$('avatarToggle'))]))
 const capture=createCameraSession(root,$,ui,readTracking,signal)
 const save=$('downloadVRM'),retry=$('liveRetry')
 const previewRing=loadRing($('loadProgress'),signal),saveRing=loadRing(save,signal)
 const transfer=new AbortController()
 let model,blob,preview,percent
 signal.addEventListener('abort',()=>{
  preview?.abort()
  if(!save.disabled)transfer.abort()
 },{once:true})

 function avatar(){
  if(!model){
   model=loadAvatar(transfer.signal,(n,hit)=>{
    if(hit||signal.aborted)return
    percent=n
    if(save.disabled)saveRing.update(n)
    if(root.dataset.phase==='loading')previewRing.update(n)
   }).then(data=>{
    blob=data
    percent=undefined
    if(!signal.aborted&&root.dataset.phase==='loading')previewRing.busy()
    return data
   },error=>{
    percent=undefined
    model=undefined
    throw error
   })
  }
  return model
 }

 save.onclick=async()=>{
  save.disabled=true
  saveRing.busy()
  if(percent!=null)saveRing.update(percent)
  try{
   const selected=ui.selectedFile
   const data=selected?.data??blob??await avatar()
   const link=document.createElement('a')
   link.href=URL.createObjectURL(data)
   link.download=selected?.filename??'S18-Live-1.0.vrm'
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   saveRing.finish()
   $('avatarNotice').textContent='已开始下载 VRM'
  }catch{
   saveRing.fail()
   $('avatarNotice').textContent='下载失败，请重试'
  }finally{
   save.disabled=false
  }
 }

 async function start(){
  const attempt=new AbortController()
  preview=attempt
  root.dataset.phase='loading'
  capture.enable()
  retry.hidden=true
  $('loadLabel').textContent=''
  previewRing.busy()
  if(percent!=null)previewRing.update(percent)
  $('engineName').textContent='准备中'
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
   previewRing.finish()
   ui.motionLabel()
   for(const button of picker)button.disabled=false
   $('clean').disabled=false
   onReady?.(view)
  }catch(error){
   if(signal.aborted)return
   attempt.abort()
   root.dataset.phase='error'
   $('engineName').textContent='预览不可用'
   capture.disable()
   previewRing.finish()
   $('loadLabel').textContent=model?'预览启动失败，仍可下载 VRM':'角色加载失败，请检查网络后重试'
   retry.hidden=false
   console.warn('Motion preview failed',error)
  }
 }
 retry.onclick=start
 start()
}
