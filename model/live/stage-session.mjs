import {createCameraSession} from './camera-session.mjs'
import {loadRing} from './load-ring.mjs'
import {bindStage} from './stage-ui.mjs'
import {bindLibrary,downloadFile} from './library-ui.mjs'
import {openShelf} from './avatar-shelf.mjs'

// A visit owns its renderer, camera and event listeners. Returning to the
// library releases all three. In-stage swaps stay within that same lifetime.
export async function startStudio(root,options){
 const {signal,library:catalog,onReady}=options
 const template=root.cloneNode(true)
 const host=root.getRootNode().host
 const query=new URLSearchParams(location.search)
 const preferences=new Map()
 const browserState={query:'',display:'grid',group:'all',collapsed:false}
 let visit,background=''
 function showLibrary(shelf,initial){
  if(signal.aborted)return
  if(!initial){
   visit.abort()
   onReady?.(null)
   const next=template.cloneNode(true)
   root.replaceWith(next)
   root=next
  }
  host?.removeAttribute('data-stage')
  visit=new AbortController()
  const lifetime=AbortSignal.any([signal,visit.signal])
  const $=id=>root.querySelector('#'+id)
  const ui=bindStage(root,$,lifetime)
  ui.assets=options.assets
  const settings=root.querySelectorAll('#panel input,#panel select')
  for(const el of settings){
   if(!preferences.has(el.id))continue
   if(el.type==='checkbox')el.checked=preferences.get(el.id)
   else el.value=preferences.get(el.id)
   el.dispatchEvent(new Event(el.type==='range'?'input':'change'))
  }
  if(background)root.querySelector('[data-bg="'+background+'"]').click()
  let leaving=false
  ui.back=()=>{
   if(leaving||root.dataset.phase==='library')return
   leaving=true
   for(const el of settings)preferences.set(el.id,el.type==='checkbox'?el.checked:el.value)
   background=root.querySelector('[data-bg].selected').dataset.bg
   if(history.state?.vrmStage)history.back()
   returnToLibrary(root,signal,catalog,shelf=>showLibrary(shelf,false))
  }
  $('stageBack').onclick=ui.back
  // A native back gesture from a manually opened avatar returns to its
  // library. Do not append navigation entries for automatic restoration.
  window.addEventListener('popstate',event=>{
   if(!event.state?.vrmStage)ui.back()
  },{signal:lifetime})
  let automatic=false
  const open=bindVisit(root,$,ui,shelf,{...options,signal:lifetime,browserState},()=>{
   if(!automatic&&!history.state?.vrmStage){
    try{history.pushState({...history.state,vrmStage:true},'')}catch{}
   }
   host?.setAttribute('data-stage','')
  })
  if(!initial){
   const list=$('libraryScroll')
   const last=Array.from(list.querySelectorAll('[data-avatar]')).find(el=>
    el.dataset.avatar===shelf.recent[0]&&el.getClientRects().length&&el.getBoundingClientRect().bottom>0)
   const target=last??$('openLocal')
   target.focus({preventScroll:true,focusVisible:false})
   return
  }
  const id=query.get('avatar')
  const last=shelf.library.get(shelf.recent[0])
  automatic=true
  if(id&&catalog.has(id))open(catalog.get(id))
  else if(!id&&last&&shelf.cached(last))open(last,true)
  automatic=false
 }
 signal.addEventListener('abort',()=>host?.removeAttribute('data-stage'),{once:true})
 showLibrary(await openShelf(catalog),true)
}

// The WebGPU canvas is removed synchronously on abort. Capture the outgoing
// frame before disposal and render the restored list in the same update.
async function returnToLibrary(stage,signal,catalog,replace){
 stage.inert=true
 const shelf=await openShelf(catalog)
 if(signal.aborted)return
 if(document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches){
  replace(shelf)
 }else if(document.startViewTransition){
  const transition=document.startViewTransition(()=>replace(shelf))
  const skip=()=>transition.skipTransition()
  signal.addEventListener('abort',skip,{once:true})
  try{await transition.finished}
  finally{signal.removeEventListener('abort',skip)}
 }else{
  const parent=stage.parentNode
  const fade=stage.animate([{opacity:1},{opacity:0}],{duration:110,easing:'ease-in',fill:'forwards'})
  await Promise.allSettled([fade.finished])
  if(signal.aborted)return
  replace(shelf)
  parent.querySelector('.studio').animate([{opacity:0},{opacity:1}],{duration:140,easing:'ease-out'})
 }
}

function bindVisit(root,$,ui,shelf,{loadAvatar,loadRenderer,readTracking,signal,onReady,browserState},enter){
 const {library}=shelf
 const capture=createCameraSession(root,$,ui,readTracking,signal)
 const save=$('downloadVRM'),retry=$('liveRetry'),keep=$('keepVRM')
 const previewRing=loadRing($('loadProgress'),signal),saveRing=loadRing(save,signal)
 const file=$('vrmFile'),localButton=$('retryFile')
 // Download and preview share a transfer. An explicit file save may finish
 // after the user has left the stage, even if the renderer failed.
 const jobs=new Map()
 function transfer(entry,progress,download=false,cacheOnly=false){
  const {id}=entry
  let job=jobs.get(id)
  if(!job){
   const controller=new AbortController()
   job={controller,listeners:new Set()}
   const report=(n,hit)=>{for(const listener of job.listeners)listener(n,hit)}
   const load=entry.local?shelf.read(entry):loadAvatar(controller.signal,report,{...entry.asset,cacheOnly})
   job.loading=load.finally(()=>jobs.delete(id))
   jobs.set(id,job)
  }
  if(progress)job.listeners.add(progress)
  if(download)job.download=true
  return job.loading
 }
 let first,blob,preview
 function choose(entry,cacheOnly=false){
  if(root.dataset.phase!=='library'||signal.aborted)return
  first=entry
  start(null,cacheOnly)
 }
 const {addChoice,rememberPosition}=bindLibrary(root,$,shelf,signal,choose,(entry,progress)=>transfer(entry,progress,true),ui.hint,browserState)
 ui.library=library
 ui.loadBreed=(id,progress)=>id===first?.id&&blob?Promise.resolve(blob):transfer(library.get(id),progress)
 let picker
 let unsaved
 let sentTimer
 function clearSent(){
  clearTimeout(sentTimer)
  delete save.dataset.sent
 }
 ui.present=(id,data)=>{
  if(save.dataset.sent!==id)clearSent()
  shelf.remember(id)
  unsaved=id==='local'?data:null
  keep.hidden=!unsaved
 }
 keep.onclick=async()=>{
  if(!unsaved)return
  const current=unsaved
  keep.disabled=true
  try{
   const entry=await shelf.save(current,$('portrait'),$('modelName').textContent)
   if(signal.aborted)return
   const button=addChoice(entry)
   ui.switchRings.set(button,loadRing(button,signal,$('avatarToggle')))
   button.disabled=false
   if(current===unsaved){
    ui.saved?.(entry.id,current)
    keep.hidden=true
    unsaved=null
    ui.character(false)
    ui.hint('已保存到本机角色库')
   }else shelf.remember(root.dataset.breed)
  }catch{ui.hint('无法保存，请检查浏览器存储空间')}
  finally{keep.disabled=false}
 }
 function open(local){
  if(!local||signal.aborted)return
  if(ui.openFile){
   ui.character(true)
   return ui.openFile(local)
  }
  if(root.dataset.phase==='loading')return
  first=blob=undefined
  ui.character(false)
  start(local)
 }
 file.onchange=()=>{const local=file.files[0];file.value='';open(local)}
 $('openLocal').onclick=localButton.onclick=$('importVRM').onclick=()=>file.click()
 root.addEventListener('dragover',e=>e.preventDefault(),{signal})
 root.addEventListener('drop',e=>{
  e.preventDefault()
  if(!root.classList.contains('hide'))open(e.dataTransfer.files[0])
 },{signal})
 signal.addEventListener('abort',()=>{
  clearSent()
  preview?.abort()
  for(const job of jobs.values())if(!job.download)job.controller.abort()
 },{once:true})

 save.onclick=async()=>{
  clearSent()
  save.disabled=true
  saveRing.busy()
  try{
   const selected=ui.selectedFile
   const data=selected?.data??blob??await transfer(first,saveRing.update,true)
   downloadFile(data,selected?.filename??first.filename)
   saveRing.finish()
   if(ui.compact&&!signal.aborted){
    save.dataset.sent=root.dataset.breed??ui.initial
    sentTimer=setTimeout(clearSent,1300)
   }
   $('avatarNotice').textContent='已开始下载 VRM'
   if($('avatarControls').hidden)ui.hint('已开始下载 VRM')
  }catch{
   saveRing.fail()
   $('avatarNotice').textContent='下载失败，请重试'
   if($('avatarControls').hidden)ui.hint('下载失败，请重试')
  }finally{save.disabled=false}
 }

 async function start(local,cacheOnly=false){
  preview?.abort()
  const entering=root.dataset.phase==='library'
  if(entering){
   rememberPosition()
   enter()
   picker=root.querySelectorAll('#avatarControls [data-breed],#importVRM')
   ui.switchRings=new Map(Array.from(picker,button=>[button,loadRing(button,signal,$('avatarToggle'))]))
  }
  localButton.hidden=true
  ui.initial=local?'local':first.id
  const label=first?.label??local?.name??'角色'
  save.hidden=!!local
  ui.identity(label,first?.portrait)
  $('modelName').textContent=label
  $('modelVersion').textContent='VRM'
  for(const button of picker)if(button.dataset.breed)button.setAttribute('aria-pressed',String(button.dataset.breed===ui.initial))
  retry.onclick=()=>start(local)
  const attempt=new AbortController()
  preview=attempt
  root.dataset.phase='loading'
  if(entering)ui.enterStage()
  capture.enable()
  retry.hidden=true
  $('loadLabel').textContent=''
  previewRing.busy()
  $('engineName').textContent='准备中'
  try{
   const data=local||blob?Promise.resolve(local||blob):transfer(first,previewRing.update,false,cacheOnly).then(result=>{
    if(!signal.aborted&&first&&first.id===ui.initial){
     blob=result
     if(!attempt.signal.aborted)previewRing.busy()
    }
    return result
   })
   const [view,loaded]=await Promise.all([loadRenderer().then(module=>{
    attempt.signal.throwIfAborted()
    return module.mountLive(root,data,capture,attempt.signal,ui)
   }),data])
   attempt.signal.throwIfAborted()
   retry.onclick=null
   root.dataset.phase='ready'
   previewRing.finish()
   ui.present(ui.initial,loaded)
   ui.updateActions()
   for(const button of picker)button.disabled=false
   $('clean').disabled=false
   onReady?.(view)
  }catch(error){
   if(attempt.signal.aborted)return
   attempt.abort()
   if(cacheOnly&&/Cached file unavailable|Local file unavailable/.test(error.message)){
    ui.back()
    return
   }
   ui.openFile=null
   root.dataset.phase='error'
   $('engineName').textContent='预览不可用'
   capture.disable()
   previewRing.finish()
   localButton.hidden=false
   $('loadLabel').textContent=local?'无法预览，请检查 VRM 文件或重试':blob?'预览启动失败，仍可下载 VRM':'角色加载失败，请检查网络后重试'
   retry.hidden=false
   console.warn('Motion preview failed',error)
  }
 }
 return choose
}
