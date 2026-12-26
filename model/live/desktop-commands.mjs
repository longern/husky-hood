// Keep the toolbar menu and key equivalents on the same command list.
// Each entry delegates to an existing control, including native file pickers.
export function desktopCommands(root,$,signal,show,dismiss){
 const toggle=$('commandToggle'),menu=$('commandMenu')
 const mod=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl+'
 const library=()=>root.dataset.phase==='library'
 const open=()=>!menu.hidden
 function entries(){
  const file=library()?$('openLocal'):$('importVRM')
  const commands=[{target:file,title:'打开 VRM 文件…',key:'o',mod:true}]
  if(library()){
   commands.push({title:'搜索角色',key:'f',mod:true,run:()=>{
    $('librarySearch').focus()
    $('librarySearch').select()
   }})
   for(const button of root.querySelectorAll('#libraryTools [data-display]')){
    commands.push({title:'以'+button.title+'显示',target:button,selected:button.getAttribute('aria-pressed')==='true',
     divider:button.dataset.display==='grid'})
   }
   commands.push({title:$('libraryScreen').hasAttribute('data-collapsed')?'显示边栏':'隐藏边栏',target:$('sidebarToggle')})
  }else{
   if(!$('downloadVRM').hidden)commands.push({target:$('downloadVRM'),title:'下载「'+$('currentName').textContent+'」的 VRM'})
   if(!$('keepVRM').hidden)commands.push({target:$('keepVRM'),title:'保存到本机角色库'})
   for(const button of root.querySelectorAll('[data-shot]')){
    commands.push({title:button.title,target:button,selected:button.getAttribute('aria-pressed')==='true',
     key:String(+button.dataset.shot+1),divider:button.dataset.shot==='0'})
   }
   commands.push({target:$('clean'),title:'纯净画面…',divider:true},
    {target:$('fullscreen'),title:root.classList.contains('expanded')?'退出全屏':'进入全屏',key:'f'})
  }
  if(!root.classList.contains('expanded')){
   commands.push({target:$('prefs'),title:$('panel').hidden?'显示动捕设置':'隐藏动捕设置',key:'i',divider:true})
  }
  return commands
 }
 function activate(command){
  if(open())dismiss(true)
  if(command.run)command.run()
  else command.target.click()
 }
 function populate(){
  menu.replaceChildren()
  for(const item of entries()){
   if(item.divider)menu.append(document.createElement('hr'))
   const button=document.createElement('button'),label=document.createElement('span')
   button.setAttribute('role',item.selected==null?'menuitem':'menuitemradio')
   if(item.selected!=null)button.setAttribute('aria-checked',String(item.selected))
   label.textContent=button.title=item.title
   button.append(label)
   button.tabIndex=-1
   button.disabled=!!item.target?.disabled
   if(item.key){
    const key=document.createElement('kbd')
    key.textContent=(item.mod?mod:'')+item.key.toUpperCase()
    button.append(key)
   }
   button.onclick=()=>activate(item)
   menu.append(button)
  }
 }
 function navigate(event){
  const buttons=Array.from(menu.querySelectorAll('button:enabled'))
  const current=buttons.indexOf(event.target)
  const positions={ArrowDown:current+1,ArrowUp:current<0?-1:current-1,Home:0,End:-1}
  if(!Object.hasOwn(positions,event.key))return
  event.preventDefault()
  if(!open())show(toggle)
  const next=Array.from(menu.querySelectorAll('button:enabled'))
  next.at(positions[event.key]%next.length)?.focus()
 }
 toggle.onkeydown=menu.onkeydown=navigate
 toggle.onclick=e=>{
  if(open())return dismiss(true)
  show(toggle)
  if(!e.detail)menu.querySelector('button:enabled')?.focus()
 }
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||e.repeat||!toggle.getClientRects().length
    ||root.classList.contains('hide')||$('cleanPrompt').open||$('avatarActions').open)return
  const target=e.composedPath()[0],key=e.key.toLowerCase()
  if(key==='escape'&&target===$('librarySearch')&&target.value){
   e.preventDefault()
   target.value=''
   target.dispatchEvent(new Event('input'))
   return
  }
  if(!e.metaKey&&!e.ctrlKey&&target.closest?.('input,select,textarea,[contenteditable]'))return
  if(key==='/'&&library()&&!e.metaKey&&!e.ctrlKey){
   e.preventDefault()
   $('librarySearch').focus()
   return
  }
  if(!['o','f','i','1','2','3'].includes(key))return
  const item=entries().find(item=>item.key===key&&!!item.mod===(e.metaKey||e.ctrlKey))
  if(!item)return
  e.preventDefault()
  dismiss()
  activate(item)
 },{signal,capture:true})
 return populate
}
