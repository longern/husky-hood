// Cache original, verified bytes. Private browsing, file:// or quota limits
// can disable Cache Storage without preventing a network-only session.
export async function assetReader(bucket,files,report){
 let cache,done=0
 try{cache=await caches.open(bucket)}catch{}
 const total=Object.values(files).reduce((sum,f)=>sum+f[1],0)
 return async function read(key){
  const [url,size,digest]=files[key]
  const cached=await cache?.match(url).catch(()=>null)
  async function bytes(response,local){
   if(!response.ok||!response.body)throw Error('HTTP '+response.status+' '+key)
   const reader=response.body.getReader(),data=new Uint8Array(size)
   let offset=0,percent=-1
   for(;;){
    const chunk=await reader.read()
    if(chunk.done)break
    if(offset+chunk.value.length>size){
     reader.cancel().catch(()=>{})
     throw Error('Unexpected size '+key)
    }
    data.set(chunk.value,offset)
    offset+=chunk.value.length
    const value=Math.floor((done+offset)*100/total)
    if(value!==percent){
     percent=value
     report((local?'正在读取缓存':'正在下载资源')+' · '+value+'%')
    }
   }
   const sha=await crypto.subtle.digest('SHA-256',data)
   const hex=Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')
   if(offset!==size||hex!==digest)throw Error('Invalid digest '+key)
   done+=size
   return data
  }
  if(cached){
   try{return await bytes(cached,true)}
   catch{await cache.delete(url).catch(()=>{})}
  }
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(180000)})
  const data=await bytes(response,false)
  if(cache)await cache.put(url,new Response(data)).catch(()=>{})
  return data
 }
}
