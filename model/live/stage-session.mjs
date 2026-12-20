import {bindStage} from './stage-ui.mjs'

// Bind the interface once. Only the renderer is replaced on preview retry.
// A failed renderer must not cancel a file the user is saving.
export function startStudio(root,{loadAvatar,loadRenderer,readTracking,signal,onReady}){
 const $=id=>root.querySelector('#'+id)
 const ui=bindStage(root,$,signal)
 const save=$('downloadVRM'),note=$('downloadStatus'),retry=$('liveRetry')
 const label=$('loadLabel'),progress=$('loadProgress')
 const transfer=new AbortController()
 let model,bytes,preview,failed=false,percent=0
 signal.addEventListener('abort',()=>{
  preview?.abort()
  if(!save.disabled)transfer.abort()
 },{once:true})

 function avatar(){
  if(!model){
   percent=0
   model=loadAvatar(transfer.signal,(n,hit)=>{
    percent=n
    if(save.disabled)note.textContent='正在准备下载 · '+n+'%'
    if(failed||signal.aborted)return
    progress.value=n
    progress.hidden=false
    label.textContent=(hit?'正在读取角色缓存':'正在加载角色')+' · '+n+'%'
   }).then(data=>{
    bytes=data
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
  note.textContent=bytes?'':'正在准备下载 · '+percent+'%'
  try{
   const data=bytes??await avatar()
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}))
   link.download='S18-Live-1.0.vrm'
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
  retry.hidden=progress.hidden=true
  $('engineName').textContent='准备中'
  label.textContent=bytes?'正在初始化预览…':'正在加载角色…'
  try{
   const [module,data]=await Promise.all([loadRenderer(),avatar()])
   signal.throwIfAborted()
   const view=await module.mountLive(root,data,readTracking,attempt.signal,ui)
   signal.throwIfAborted()
   root.dataset.phase='ready'
   $('loading').hidden=true
   $('motion').disabled=$('importVRM').disabled=$('clean').disabled=false
   onReady?.(view)
  }catch(error){
   if(signal.aborted)return
   failed=true
   attempt.abort()
   root.dataset.phase='error'
   $('engineName').textContent='预览不可用'
   $('cam').disabled=true
   progress.hidden=true
   label.textContent=model?'预览启动失败，仍可下载 VRM':'角色加载失败，请检查网络后重试'
   retry.hidden=false
   console.warn('Motion preview failed',error)
  }
 }
 retry.onclick=start
 start()
}
