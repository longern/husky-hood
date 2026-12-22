import {loadAvatar} from './avatar-source.mjs'
import {startStudio} from './stage-session.mjs'

// The inline bootstrap executes before the large payload tags. Local files
// need no HTTP request, service worker or storage permission.
const embedded=new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}))
async function raw(key){
 await embedded
 const text=document.getElementById('pkg-'+key).textContent.trim()
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
let rendererURL
startStudio(document.querySelector('.studio'),{
 signal:new AbortController().signal,
 async loadAvatar(signal,progress,key='avatar'){
  const url=URL.createObjectURL(new Blob([await raw('loader')],{type:'text/javascript'}))
  try{
   return await loadAvatar(()=>new Worker(url,{type:'module',name:'Husky avatar'}),
    document.getElementById('pkg-'+key).textContent,signal,progress)
  }finally{URL.revokeObjectURL(url)}
 },
 async loadRenderer(){
  // The same URL also starts the worker after the VRM is available.
  if(rendererURL)URL.revokeObjectURL(rendererURL)
  rendererURL=URL.createObjectURL(new Blob([await raw('main')],{type:'text/javascript'}))
  return import(rendererURL)
 },
 async readTracking(signal,kind='base'){
  const files={}
  const sources={glr:['glr'],hmr:['hmr'],hands:['detector','hand'],base:['track','vision','locator','person'],full:['full'],lite:['lite'],face:['facemesh','blend']}
  for(const key of sources[kind]){
   signal.throwIfAborted()
   files[key]=await raw(key)
  }
  return files
 },
 onReady(player){
  URL.revokeObjectURL(rendererURL)
  Object.defineProperty(window,'vrm',{get:()=>player.vrm})
  window.setview=player.setview
  window.renderOnce=player.renderOnce
  window.ready=true
 }
})
