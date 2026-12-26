import {maxAvatarBytes} from './avatar-profile.mjs'

// The catalog is controlled by the deployment, never by a model. A bare
// deployment and ?library=local need no network request for an avatar.
export function readLibrary(data,base){
 if(data?.version!==1||!Array.isArray(data.avatars)||data.avatars.length>48)throw Error('Invalid library')
 const entries=new Map()
 for(const {id,label,filename,url,bytes,sha256,portrait} of data.avatars){
  if(typeof url!=='string'||!url.trim()||url.length>2048)throw Error('Invalid avatar URL')
  const path=new URL(url,base)
  if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(id)||entries.has(id)||id==='local'||
     typeof label!=='string'||!label.trim()||label.length>40||
     typeof filename!=='string'||!/^[-\w.]{1,100}\.vrm$/i.test(filename)||
     !Number.isInteger(bytes)||bytes<28||bytes>maxAvatarBytes||
     typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256)||
     path.username||path.password||
     !(path.protocol==='https:'||path.protocol==='http:'&&path.origin===new URL(base).origin))
    throw Error('Invalid avatar entry')
  path.searchParams.set('v',sha256.slice(0,12))
  const image=portrait&&new URL(portrait,base)
  if(image&&(image.origin!==new URL(base).origin||image.password||image.username||!image.pathname.endsWith('.webp')))throw Error('Invalid portrait')
  entries.set(id,{id,label,filename,portrait:image?.href,asset:{url:path.href,bytes,sha256}})
 }
 return entries
}

export async function setupLibrary(root,assets,signal){
 const mode=new URLSearchParams(location.search).get('library')
 const entries=new Map()
 if(mode==='catalog'){
  try{
   const url=new URL('avatars.json',location.href)
   const response=await fetch(url,{signal,credentials:'omit',cache:'no-cache',redirect:'error'})
   if(!response.ok)throw Error('HTTP '+response.status)
   return readLibrary(await response.json(),url)
  }catch(error){
   signal.throwIfAborted()
   console.warn('Library unavailable',error)
   root.querySelector('#libraryStatus').textContent='角色目录暂不可用，可打开本机 VRM。'
  }
 }else if(mode!=='local'){
  for(const [id,label] of [['husky','哈士奇'],['husky2','哈士奇2'],['shiba','柴犬'],['tiger','白虎'],['graydog','灰犬']]){
   const asset=assets[id==='husky'?'avatar':id]
   if(asset)entries.set(id,{id,label,asset,filename:asset.name.split('/').pop(),
    portrait:new URL('./portraits/'+id+'.webp',new URL(asset.url,document.baseURI)).href})
  }
 }
 return entries
}
