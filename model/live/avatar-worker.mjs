import {readAvatar} from './avatar-source.mjs'

self.onmessage=async({data})=>{
 try{
  const blob=await readAvatar(data,new AbortController().signal,
   (...progress)=>postMessage({progress}))
  postMessage({blob})
 }catch(error){
  postMessage({error:error.message||String(error)})
 }
}
