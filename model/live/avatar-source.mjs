import {readMotionAsset} from './remote-assets.mjs'

// A Blob can be cloned into the renderer without copying a full VRM on the
// page thread. It also stays available for download and for restoring S18.
export async function readAvatar(source,signal,progress){
 signal.throwIfAborted()
 let bytes
 if(typeof source==='string'){
  // Embedded, gzip-compressed package in the offline player.
  const packed=Uint8Array.fromBase64?Uint8Array.fromBase64(source):Uint8Array.from(atob(source),c=>c.charCodeAt(0))
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  bytes=await new Response(stream).arrayBuffer()
 }else bytes=await readMotionAsset(source,signal,progress)
 signal.throwIfAborted()
 return new Blob([bytes],{type:'model/gltf-binary'})
}

// The transfer belongs to the studio session, independently of renderer
// retries. Fall back only for worker startup failures, not failed downloads.
export async function loadAvatar(createWorker,source,signal,progress){
 signal.throwIfAborted()
 let worker,abort,result
 try{
  worker=createWorker()
  result=await new Promise((resolve,reject)=>{
   abort=()=>reject(signal.reason)
   signal.addEventListener('abort',abort,{once:true})
   worker.onerror=event=>{
    event.preventDefault()
    reject(Error(event.message||'Avatar worker unavailable'))
   }
   worker.onmessageerror=()=>reject(Error('Avatar worker message failed'))
   worker.onmessage=({data})=>{
    if(data.progress)progress?.(...data.progress)
    else resolve(data)
   }
   worker.postMessage(source)
  })
 }catch(error){
  signal.throwIfAborted()
  console.warn('Avatar worker unavailable, using local loader',error)
  return readAvatar(source,signal,progress)
 }finally{
  if(abort)signal.removeEventListener('abort',abort)
  worker?.terminate()
 }
 signal.throwIfAborted()
 if(result.error)throw Error(result.error)
 return result.blob
}
