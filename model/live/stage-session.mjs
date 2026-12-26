import {createCameraSession} from './camera-session.mjs'
import {loadRing} from './load-ring.mjs'
import {bindStage} from './stage-ui.mjs'

// Bind the interface once. Only the renderer is replaced on preview retry.
// A failed renderer must not cancel a file the user is saving.
export function startStudio(root,{library,loadAvatar,loadRenderer,readTracking,signal,onReady}){
 const $=id=>root.querySelector('#'+id)
 const ui=bindStage(root,$,signal)
 const first=library.values().next().value
 ui.library=library
 ui.loadBreed=(id,progress)=>id===first?.id?avatar():loadAvatar(signal,progress,library.get(id).asset)
 const picker=root.querySelectorAll('#avatarControls [data-breed],#importVRM')
 ui.switchRings=new Map(Array.from(picker,button=>[button,loadRing(button,signal,$('avatarToggle'))]))
 const capture=createCameraSession(root,$,ui,readTracking,signal)
 const save=$('downloadVRM'),retry=$('liveRetry')
 const previewRing=loadRing($('loadProgress'),signal),saveRing=loadRing(save,signal)
 let transfer=new AbortController()
 const file=$('vrmFile'),localButton=$('openLocal')
 const title=first?'下载'+first.label:''
 save.hidden=!first
 save.title=save.querySelector('span').textContent=title+' · VRM 1.0'
 save.setAttribute('aria-label',title)
 $('modelName').textContent=first?.label??'打开角色'
 $('modelVersion').textContent=first?'VRM 1.0':'VRM 0.x / 1.0'
 let model,blob,preview,percent
 function open(local){
  if(!local||signal.aborted)return
  ui.character(true)
  if(ui.openFile)return ui.openFile(local)
  ui.character(false)
  start(local)
 }
 file.onchange=()=>{const local=file.files[0];file.value='';open(local)}
 localButton.onclick=$('importVRM').onclick=()=>file.click()
 root.addEventListener('dragover',e=>e.preventDefault(),{signal})
 root.addEventListener('drop',e=>{
  e.preventDefault()
  if(!root.classList.contains('hide'))open(e.dataTransfer.files[0])
 },{signal})
 signal.addEventListener('abort',()=>{
  preview?.abort()
  if(!save.disabled)transfer.abort()
 },{once:true})

 function avatar(){
  if(!model){
   const controller=transfer
   model=loadAvatar(controller.signal,(n,hit)=>{
    if(controller!==transfer)return
    if(hit||signal.aborted)return
    percent=n
    if(save.disabled)saveRing.update(n)
    if(ui.initial===first.id&&root.dataset.phase==='loading')previewRing.update(n)
   },first.asset).then(data=>{
    controller.signal.throwIfAborted()
    blob=data
    percent=undefined
    if(!signal.aborted&&ui.initial===first.id&&root.dataset.phase==='loading')previewRing.busy()
    return data
   },error=>{
    if(controller!==transfer)throw error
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
   link.download=selected?.filename??first.filename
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

 async function start(local){
  preview?.abort()
  if(local&&!save.disabled&&model&&!blob){
   transfer.abort()
   transfer=new AbortController()
   model=undefined
   percent=undefined
  }
  localButton.hidden=true
  ui.initial=local?'local':first.id
  retry.onclick=()=>start(local)
  const attempt=new AbortController()
  preview=attempt
  root.dataset.phase='loading'
  capture.enable()
  retry.hidden=true
  $('loadLabel').textContent=''
  previewRing.busy()
  if(!local&&percent!=null)previewRing.update(percent)
  $('engineName').textContent='准备中'
  try{
   // Download and initialize the independent renderer in parallel. Observe
   // both promises immediately so either failure can unlock the retry UI.
   const data=local?Promise.resolve(local):avatar()
   const [view]=await Promise.all([loadRenderer().then(module=>{
    attempt.signal.throwIfAborted()
    return module.mountLive(root,data,capture,attempt.signal,ui)
   }),data])
   attempt.signal.throwIfAborted()
   retry.onclick=null
   root.dataset.phase='ready'
   previewRing.finish()
   ui.motionLabel()
   for(const button of picker)button.disabled=false
   $('clean').disabled=false
   onReady?.(view)
  }catch(error){
   if(attempt.signal.aborted)return
   attempt.abort()
   ui.openFile=null
   root.dataset.phase='error'
   $('engineName').textContent='预览不可用'
   capture.disable()
   previewRing.finish()
   localButton.hidden=false
   $('loadLabel').textContent=local?'无法预览，请检查 VRM 文件或重试':model?'预览启动失败，仍可下载 VRM':'角色加载失败，请检查网络后重试'
   retry.hidden=false
   console.warn('Motion preview failed',error)
  }
 }
 if(first)start()
 else{
  ui.allowHarness(false)
  root.dataset.phase='empty'
  $('engineName').textContent='待载入'
  localButton.hidden=false
 }
}
