// Workers and the two online motion entry points use the same byte cache.
// Never store an unverified payload or let a storage error block a download.
async function openBucket(name){
 try{return await caches.open(name)}catch{return null}
}

async function verified(response,size,digest,signal,progress){
 if(!response.ok||!response.body)throw Error('HTTP '+response.status)
 const reader=response.body.getReader(),data=new Uint8Array(size)
 let offset=0
 const cancel=()=>{reader.cancel().catch(()=>{})}
 signal.addEventListener('abort',cancel,{once:true})
 try{
  for(;;){
   signal.throwIfAborted()
   const chunk=await reader.read()
   if(chunk.done)break
   if(offset+chunk.value.length>size){
    cancel()
    throw Error('Unexpected asset size')
   }
   data.set(chunk.value,offset)
   offset+=chunk.value.length
   progress(offset)
  }
 }finally{
  signal.removeEventListener('abort',cancel)
  reader.releaseLock()
 }
 signal.throwIfAborted()
 if(offset!==size)throw Error('Incomplete asset')
 const sha=await crypto.subtle.digest('SHA-256',data)
 const hex=Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')
 if(hex!==digest)throw Error('Invalid digest')
 return data
}

async function read(cache,[url,size,digest],signal,progress,local=false){
 signal.throwIfAborted()
 const cached=await cache?.match(url).catch(()=>null)
 if(cached){
  try{
   const bytes=await verified(cached,size,digest,signal,n=>progress(n,true))
   signal.throwIfAborted()
   return bytes
  }catch{
   signal.throwIfAborted()
   await cache.delete(url).catch(()=>{})
  }
 }
 const options={signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'}
 let response=await fetch(url,options)
 // A CDN edge can hold a 404 during a Pages rollout. Keep the version in
 // the retry URL but save successful bytes under the original URL only.
 if(local&&response.status===404){
  const retry=new URL(url)
  retry.searchParams.set('retry','1')
  response=await fetch(retry,options)
 }
 const bytes=await verified(response,size,digest,signal,n=>progress(n,false))
 signal.throwIfAborted()
 if(cache){
  try{
   const older=local?await cache.keys(url,{ignoreSearch:true}):[]
   await cache.put(url,new Response(bytes))
   for(const key of older)if(key.url!==url)await cache.delete(key)
  }catch{/* The verified bytes are still usable if storage is full. */}
 }
 signal.throwIfAborted()
 return bytes
}

// Local versioned VRM and compressed tracker packages. Development builds
// have mutable URLs and intentionally bypass persistent storage.
export async function readMotionAsset(asset,signal,progress){
 const url=new URL(asset.url,document.baseURI).href
 if(!asset.sha256||!globalThis.crypto?.subtle){
  const response=await fetch(url,{signal,cache:'no-store'})
  if(!response.ok)throw Error('HTTP '+response.status)
  return response.arrayBuffer()
 }
 const cache=await openBucket('husky-motion-v1')
 let previous=-1
 const bytes=await read(cache,[url,asset.bytes,asset.sha256],signal,(n,hit)=>{
  const percent=Math.floor(n*100/asset.bytes)
  if(previous!==percent)progress?.(percent,hit)
  previous=percent
 },true)
 return bytes.buffer
}

// The optional model pipelines each have a private bucket with pinned URLs.
export async function assetReader(bucket,files,report){
 const cache=await openBucket(bucket)
 const total=Object.values(files).reduce((sum,f)=>sum+f[1],0)
 const received=new Map()
 let done=0,percent=-1
 return async function load(key){
  const data=await read(cache,files[key],AbortSignal.timeout(180000),(n,hit)=>{
   received.set(key,n)
   const value=Math.floor([...received.values()].reduce((sum,bytes)=>sum+bytes,0)*100/total)
   if(value!==percent)report((hit?'正在读取缓存':'正在下载资源')+' · '+value+'%')
   percent=value
  })
  done+=data.byteLength
  if(done===total&&cache?.keys){
   const keep=new Set(Object.values(files).map(f=>f[0]))
   try{
    for(const key of await cache.keys())if(!keep.has(key.url))await cache.delete(key)
   }catch{}
  }
  return data
 }
}
