import {maxAvatarBytes} from './avatar-profile.mjs'

// The catalog is controlled by the deployment, never by a model. A bare
// deployment and ?library=local need no network request for an avatar.
export function readLibrary(data,base){
 if(data?.version!==1||!Array.isArray(data.avatars)||data.avatars.length>48)throw Error('Invalid library')
 const entries=new Map()
 for(const {id,label,filename,url,bytes,sha256} of data.avatars){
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
  entries.set(id,{id,label,filename,asset:{url:path.href,bytes,sha256}})
 }
 return entries
}

export async function setupLibrary(root,assets,signal){
 const grid=root.querySelector('.breeds')
 const templates=new Map(Array.from(grid.children,button=>[button.dataset.breed,button]))
 const mode=new URLSearchParams(location.search).get('library')
 let entries=new Map()
 if(mode==='catalog'){
  const url=new URL('avatars.json',location.href)
  try{
   const response=await fetch(url,{signal,credentials:'omit',cache:'no-cache',redirect:'error'})
   if(!response.ok)throw Error('HTTP '+response.status)
   entries=readLibrary(await response.json(),url)
  }catch(error){
   signal.throwIfAborted()
   console.warn('Library unavailable',error)
   root.querySelector('#modelStatus').textContent='角色目录暂不可用，可打开本机 VRM。'
  }
 }else if(mode!=='local'){
  for(const [id,button] of templates){
   const asset=assets[id==='husky'?'avatar':id]
   if(asset)entries.set(id,{id,asset,label:button.querySelector('span').textContent,filename:asset.name.split('/').pop()})
  }
 }
 grid.replaceChildren()
 grid.hidden=!entries.size
 for(const {id,label} of entries.values()){
  const button=templates.get(id)??document.createElement('button')
  if(!button.dataset.breed){
   button.dataset.breed=id
   button.disabled=true
   const icon=document.createElement('i')
   icon.className='avatarIcon'
   icon.append(root.querySelector('#importVRM svg').cloneNode(true))
   button.append(icon,document.createElement('span'))
  }
  button.querySelector('span').textContent=label
  button.setAttribute('aria-pressed',String(!grid.childElementCount))
  grid.append(button)
 }
 return entries
}
