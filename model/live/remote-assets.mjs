// Workers and the two online motion entry points use the same byte cache.
// Never store an unverified payload or let a storage error block a download.
async function openBucket(name){
 try{return await caches.open(name)}catch{return null}
}

class AssetMismatch extends Error{}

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
    throw new AssetMismatch('Unexpected asset size')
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
 if(offset!==size)throw new AssetMismatch('Incomplete asset')
 const sha=await crypto.subtle.digest('SHA-256',data)
 const hex=Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')
 if(hex!==digest)throw new AssetMismatch('Invalid digest')
 return data
}

async function read(cache,[url,size,digest],signal,progress,local=false,cacheOnly=false){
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
 if(cacheOnly)throw Error('Cached file unavailable')
 const options={signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'}
 const response=await fetch(url,options)
 const check=res=>verified(res,size,digest,signal,n=>progress(n,false))
 let bytes
 try{
  bytes=await check(response)
 }catch(error){
  signal.throwIfAborted()
  // Pages can briefly serve the previous build with HTTP 200. Retry
  // once on a fresh CDN key, keeping the original version and digest.
  if(!local||!(response.status===404||error instanceof AssetMismatch))throw error
  const retry=new URL(url)
  retry.searchParams.set('retry','1')
  bytes=await check(await fetch(retry,options))
 }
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
 const url=new URL(asset.url,globalThis.document?.baseURI).href
 if(!asset.sha256||!globalThis.crypto?.subtle){
  if(asset.cacheOnly)throw Error('Cached file unavailable')
  const response=await fetch(url,{signal,cache:'no-store'})
  if(!response.ok)throw Error('HTTP '+response.status)
  return response.arrayBuffer()
 }
 const cache=await openBucket('husky-motion-v1')
 let previous=-1
 const bytes=await read(cache,[url,asset.bytes,asset.sha256],signal,(n,hit)=>{
  const percent=Math.floor(n*100/asset.bytes)
  if(percent>previous){
   progress?.(percent,hit)
   previous=percent
  }
 },true,asset.cacheOnly)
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
