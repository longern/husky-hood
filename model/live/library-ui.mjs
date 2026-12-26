import {libraryBrowser} from './library-browser.mjs'
import {loadRing} from './load-ring.mjs'
import {modalMotion} from './dialog-motion.mjs'

export function downloadFile(blob,filename){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob)
 link.download=filename
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

function portrait(slot,entry){
 const fallback=()=>{slot.textContent=entry.label.slice(0,1)}
 if(!entry.portrait)return fallback()
 const image=new Image()
 image.alt=''
 image.draggable=false
 image.referrerPolicy='no-referrer'
 image.onerror=fallback
 image.src=entry.portrait
 slot.append(image)
}

export function bindLibrary(root,$,shelf,signal,choose,download,speak,state){
 const {library,recent,cached}=shelf
 const grid=root.querySelector('.breeds')
 const list=$('libraryScroll'),dialog=$('avatarActions'),actions=modalMotion(dialog,signal)
 const close=()=>actions.close()
 const status=$('libraryStatus')
 const rings=new Map()
 const pending=new Set()
 const browser=libraryBrowser(root,$,shelf,signal,state)
 const size=entry=>entry.asset?.size||((entry.asset?.bytes??entry.bytes)/1e6).toFixed(1)+' MB'
 list.onscroll=()=>$('libraryBar').classList.toggle('scrolled',list.scrollTop>48)
 $('closeActions').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 dialog.onpointerdown=e=>{
  const box=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientY<box.top||e.clientY>box.bottom||e.clientX<box.left||e.clientX>box.right))close()
 }

 window.addEventListener('resize',()=>{if(dialog.open)close()},{signal})
 function menu(entry,card,point){
  const remove=$('removeAvatar'),save=$('libraryDownload')
  $('fileTitle').textContent=entry.label
  $('fileInfo').textContent=[entry.filename,size(entry)].join(' · ')
  remove.hidden=!cached(entry)||pending.has(entry.id)
  remove.textContent=entry.local?'从本机角色库移除':'移除缓存'
  save.disabled=pending.has(entry.id)
  save.onclick=async()=>{
   close()
   const ring=rings.get(card)
   pending.add(entry.id)
   ring.busy()
   try{
    downloadFile(await download(entry,ring.update),entry.filename)
    ring.finish()
    speak('已开始下载 '+entry.label)
    if(await shelf.check(entry))for(const el of list.querySelectorAll('[data-avatar]')){
     if(el.dataset.avatar===entry.id)el.querySelector('.cloud').setAttribute('hidden','')
    }
    if(!signal.aborted)browser.update()
   }catch{
    ring.finish()
    speak('下载失败，请重试')
   }finally{pending.delete(entry.id)}
  }
  remove.onclick=async()=>{
   if(entry.local&&!remove.dataset.confirm){
    remove.dataset.confirm='yes'
    remove.textContent='确认移除本机副本'
    return
   }
   if(!await actions.close())return
   try{
    await shelf.remove(entry)
    if(!signal.aborted&&root.dataset.phase==='library')render()
    speak(entry.local?'已移除本机副本':'已移除缓存')
   }catch{speak('无法移除，请重试')}
  }
  delete remove.dataset.confirm
  actions.show()
  if(browser.wide.matches){
   const rect=card.querySelector('.avatarMore').getBoundingClientRect()
   const x=point?.clientX||rect.right-dialog.offsetWidth
   const y=point?.clientY||rect.bottom
   dialog.style.left=Math.max(8,Math.min(x,innerWidth-dialog.offsetWidth-8))+'px'
   dialog.style.top=Math.max(8,y+dialog.offsetHeight+8>innerHeight?(point?.clientY||rect.top)-dialog.offsetHeight:y)+'px'
   save.focus({preventScroll:true,focusVisible:false})
  }else{
   dialog.style.left=dialog.style.top=''
  }
 }
 function addCard(parent,entry,compact=false){
  const card=$('avatarCard').content.firstElementChild.cloneNode(true)
  const button=card.querySelector('.avatarSelect'),more=card.querySelector('.avatarMore')
  button.dataset.avatar=entry.id
  button.querySelector('b').textContent=entry.label
  button.querySelector('.cloud').toggleAttribute('hidden',cached(entry))
  button.onclick=()=>{if(!dialog.open)choose(entry)}
  more.setAttribute('aria-label',entry.label+'的更多操作')
  more.onclick=()=>menu(entry,card)
  card.querySelector('.filename').textContent=entry.filename
  card.querySelector('.fileSize').textContent=size(entry)
  if(compact)more.hidden=true
  portrait(button.querySelector('.avatarIcon'),entry)
  let hold,x,y
  const cancel=()=>clearTimeout(hold)
  signal.addEventListener('abort',cancel,{once:true})
  button.onpointerdown=e=>{
   if(!e.isPrimary||e.button)return
   x=e.clientX;y=e.clientY
   if(e.pointerType==='mouse')return
   hold=setTimeout(()=>menu(entry,card),520)
  }
  button.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>9)cancel()}
  button.onpointerleave=button.onpointercancel=button.onpointerup=cancel
  card.oncontextmenu=e=>{e.preventDefault();cancel();if(!dialog.open)menu(entry,card,e)}
  parent.append(card)
  rings.set(card,loadRing(button,signal))
 }
 function addChoice(entry){
  const button=document.createElement('button')
  button.dataset.breed=entry.id
  if(!shelf.remote&&!entry.local)button.id=entry.id==='husky'?'restore':entry.id
  button.disabled=true
  const slot=document.createElement('i'),name=document.createElement('span')
  slot.className='avatarIcon'
  portrait(slot,entry)
  name.textContent=entry.label
  button.append(slot,name)
  grid.append(button)
  grid.hidden=false
  return button
 }
 function render(){
  const saved=$('savedAvatars'),builtins=$('catalogAvatars'),last=$('recentAvatars')
  rings.clear()
  for(const parent of [saved,builtins,last,grid])parent.replaceChildren()
  for(const entry of library.values()){
   addCard(entry.local?saved:builtins,entry)
   addChoice(entry)
  }
  grid.hidden=!library.size
  $('libraryEmpty').hidden=!!library.size
  $('libraryGroup').textContent=shelf.remote?'在线角色':'内置角色'
  for(const id of recent){
   if(id!=='local')addCard(last,library.get(id),true)
  }
  for(const parent of [saved,builtins,last])parent.parentElement.hidden=!parent.childElementCount
  browser.update()
 }
 render()
 if(recent[0]==='local')status.textContent='上次的本机文件未保存，请重新打开。'
 return addChoice
}
