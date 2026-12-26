// The library reads only cache keys on entry. Opening a remote avatar still
// verifies its complete payload in the existing transfer worker.
const localBucket='vrm-saved-v1'
const localKey='vrm-files-v1'
const remoteBucket='husky-motion-v1'
const keyFor=id=>new URL('/.vrm-library/'+id,location.origin).href
const source=entry=>entry.local?keyFor(entry.id):new URL(entry.asset.url,document.baseURI).href
function stored(key){
 try{
  const data=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(data))return data
 }catch{}
 return []
}
async function keys(name){
 try{return new Set((await (await caches.open(name)).keys()).map(key=>key.url))}
 catch{return new Set()}
}

export async function openShelf(catalog){
 const library=new Map(catalog)
 const mode=new URLSearchParams(location.search).get('library')
 const remote=mode==='catalog'
 const recentKey='vrm-recent-v1:'+(remote?new URL('avatars.json',location.href).href:catalog.size?'builtin':'local')
 const [saved,available]=await Promise.all([keys(localBucket),keys(remoteBucket)])
 const files=stored(localKey).filter(item=>item&&/^file\.[0-9a-f-]{36}$/.test(item.id)&&
  typeof item.label==='string'&&typeof item.filename==='string'&&saved.has(keyFor(item.id)))
 for(const item of files)library.set(item.id,{...item,local:true,
  portrait:/^data:image\/(webp|png);base64,/.test(item.portrait)?item.portrait:null})
 const recent=stored(recentKey).filter(id=>id==='local'||library.has(id)).slice(0,6)
 function update(){
  try{localStorage.setItem(recentKey,JSON.stringify(recent))}catch{}
 }
 function remember(id){
  const i=recent.indexOf(id)
  if(i>=0)recent.splice(i,1)
  recent.unshift(id)
  if(recent.length>6)recent.pop()
  update()
 }
 async function save(file,canvas,label){
  // Never store a local model, its title or a thumbnail without a user action.
  const id='file.'+crypto.randomUUID()
  const item={id,filename:file.name,label:label||file.name,bytes:file.size,portrait:canvas.toDataURL('image/webp',.87)}
  const bucket=await caches.open(localBucket)
  await bucket.put(keyFor(id),new Response(file))
  try{
   localStorage.setItem(localKey,JSON.stringify([item,...stored(localKey)]))
  }catch(error){
   await bucket.delete(keyFor(id))
   throw error
  }
  const index=recent.indexOf('local')
  if(index>=0)recent.splice(index,1)
  remember(id)
  const entry={...item,local:true}
  library.set(id,entry)
  return entry
 }
 async function remove(entry){
  const bucket=await caches.open(entry.local?localBucket:remoteBucket)
  if(entry.local){
   localStorage.setItem(localKey,JSON.stringify(stored(localKey).filter(item=>item.id!==entry.id)))
   library.delete(entry.id)
  }
  await bucket.delete(source(entry))
  available.delete(source(entry))
  const index=recent.indexOf(entry.id)
  if(index>=0)recent.splice(index,1)
  update()
 }
 return {library,remote,recent,remember,save,remove,
  cached:entry=>entry.local||available.has(source(entry)),
  async check(entry){
   if(entry.local)return true
   const url=source(entry)
   if((await keys(remoteBucket)).has(url))available.add(url)
   else available.delete(url)
   return available.has(url)
  },
  async read(entry){
   const hit=await (await caches.open(localBucket)).match(source(entry))
   if(!hit)throw Error('Local file unavailable')
   return hit.blob()
  }
 }
}
