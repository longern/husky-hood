import {createStage} from './render-stage.mjs'

// The ESM player is also its own worker entry point, including when the
// offline player loads it from a blob URL. No second Three bundle is needed.
if(typeof document==='undefined'&&typeof self!=='undefined'){
 const controller=new AbortController()
 let stage
 self.onmessage=async({data:{id,op,value}})=>{
  try{
   if(op==='init'){
    stage=await createStage(value.canvas,value.width,controller.signal,
     status=>postMessage({status}),()=>postMessage({lost:true}))
    op='load'
    value=value.avatar
   }
   const result=op==='load'?await stage.load(value):await stage.draw(value)
   postMessage({id,result})
  }catch(error){
   postMessage({id,error:String(error?.stack||error)})
  }
 }
}

function connect(url,signal,report,lost){
 const worker=new Worker(url,{type:'module',name:'Husky preview'})
 const pending=new Map()
 let serial=0,closed,started=false
 function close(error){
  if(closed)return
  closed=error
  worker.terminate()
  for(const {reject} of pending.values())reject(error)
  pending.clear()
  signal.removeEventListener('abort',abort)
 }
 const abort=()=>close(signal.reason)
 signal.addEventListener('abort',abort,{once:true})
 worker.onerror=event=>{
  event.preventDefault()
  close(Error(event.message||'Cannot start preview worker'))
  if(started)lost()
 }
 worker.onmessage=({data})=>{
  if(data.status)return report(data.status)
  if(data.lost)return lost()
  const call=pending.get(data.id)
  if(!call)return
  pending.delete(data.id)
  if(data.error)call.reject(Error(data.error))
  else{
   started=true
   call.resolve(data.result)
  }
 }
 function call(op,value,transfer=[]){
  return new Promise((resolve,reject)=>{
   if(closed)throw closed
   const id=++serial
   worker.postMessage({id,op,value},transfer)
   pending.set(id,{resolve,reject})
  })
 }
 return {call,close}
}

export async function openPreview(avatar,signal,report,lost){
 signal.throwIfAborted()
 const canvas=document.createElement('canvas')
 if(navigator.gpu&&canvas.transferControlToOffscreen&&globalThis.Worker&&
   new URLSearchParams(location.search).get('renderer')!=='main'){
  let client
  try{
   client=connect(import.meta.url,signal,report,lost)
   const surface=canvas.transferControlToOffscreen()
   // Keep the original buffer available to download, restore and retry.
   const copy=avatar.slice(0)
   const rig=await client.call('init',{canvas:surface,width:innerWidth,avatar:copy},[surface,copy])
   return {canvas,rig,thread:'worker',draw:frame=>client.call('draw',frame),
    load:data=>{
     const copy=data===avatar?data.slice(0):data
     return client.call('load',copy,[copy])
    }}
  }catch(error){
   client?.close(error)
   signal.throwIfAborted()
   console.warn('Preview worker unavailable, using local renderer',error)
  }
 }
 // A transferred HTML canvas cannot be taken back on the main thread.
 const local=document.createElement('canvas')
 const stage=await createStage(local,innerWidth,signal,report,lost)
 const rig=await stage.load(avatar)
 return {canvas:local,rig,thread:'main',draw:stage.draw,load:stage.load,get vrm(){return stage.vrm}}
}
