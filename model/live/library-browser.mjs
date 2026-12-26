// The same cards back the desktop collection and the compact grouped view.
// Keep search, sort order and sidebar state across a trip to the stage.
export function libraryBrowser(root,$,shelf,signal,state){
 const wide=matchMedia('(min-width:761px) and (min-height:531px)')
 const screen=$('libraryScreen'),list=$('libraryScroll'),search=$('librarySearch')
 const large=screen.querySelector('.libraryContent>h1'),small=$('libraryBar').querySelector('strong')
 // Interpolate both headings from the same offset. A timed transition would
 // keep running after scrolling stops or changes direction.
 const collapse=44
 let previous
 function title(){
  const y=Math.min(collapse,Math.max(0,list.scrollTop))
  if(previous===y)return
  previous=y
  const clamp=t=>Math.max(0,Math.min(1,t))
  large.style.setProperty('--large-title',clamp((28-y)/20))
  small.style.setProperty('--compact-title',clamp((y-15)/(collapse-15)))
 }
 list.onscroll=title

 // Adding Recents can push the entire grid down. Keep its visible row
 // anchored when scrolled, but show the new section at the top.
 function rememberPosition(){
  const top=list.scrollTop
  state.position={top}
  if(top<collapse)return
  const edge=$('libraryBar').getBoundingClientRect().bottom
  for(const card of list.querySelectorAll('.avatarGrid [data-avatar]')){
   const rect=card.getBoundingClientRect()
   if(rect.bottom<=edge||rect.top>=innerHeight)continue
   state.position={top,id:card.dataset.avatar,y:rect.top}
   break
  }
 }
 function restorePosition(){
  if(!state.position)return
  const {top,id,y}=state.position
  const card=id&&list.querySelector('.avatarGrid [data-avatar="'+CSS.escape(id)+'"]')
  list.scrollTop=card?.getClientRects().length?list.scrollTop+card.getBoundingClientRect().top-y:top
  title()
 }
 const sidebar=$('librarySidebar'),toggle=$('sidebarToggle')
 const groups=Array.from(sidebar.querySelectorAll('[data-group]'))
 const displays=screen.querySelectorAll('[data-display]')
 const empty=$('noMatches'),recent=$('recentGroup')
 const {library,cached}=shelf
 const filter={
  all:()=>true,recent:entry=>shelf.recent.includes(entry.id),
  saved:entry=>entry.local,catalog:entry=>!entry.local,cached:entry=>!entry.local&&cached(entry)
 }
 const messages={recent:'还没有最近使用的角色',saved:'打开本机 VRM 后，可在角色面板中保存到这里。',cached:'还没有已缓存的角色'}
 search.value=state.query
 const catalog=sidebar.querySelector('[data-group=catalog]')
 catalog.querySelector('span').textContent=shelf.remote?'在线角色':'内置角色'
 const localOnly=![...library.values()].some(entry=>!entry.local)
 catalog.hidden=sidebar.querySelector('[data-group=cached]').hidden=localOnly
 function update(){
  const query=search.value.trim().toLowerCase()
  const counts={all:0,recent:0,saved:0,catalog:0,cached:0}
  let visible=0
  for(const card of list.querySelectorAll('.avatarCard')){
   const entry=library.get(card.querySelector('[data-avatar]').dataset.avatar)
   if(!wide.matches){
    card.hidden=false
    card.style.removeProperty('order')
    continue
   }
   for(const key of Object.keys(filter))if(filter[key](entry))counts[key]++
   card.hidden=!filter[state.group](entry)||!(entry.label+' '+entry.filename).toLowerCase().includes(query)
   card.style.order=state.group==='recent'?shelf.recent.indexOf(entry.id):''
   if(!card.hidden)visible++
  }
  empty.hidden=!wide.matches||!!visible||!library.size
  empty.textContent=query?'没有找到匹配的角色':messages[state.group]||'暂无角色'
  for(const button of groups){
   const group=button.dataset.group
   button.setAttribute('aria-pressed',String(group===state.group))
   button.querySelector('small').textContent=counts[group]||''
   if(group===state.group)$('groupTitle').textContent=button.querySelector('span').textContent
  }
 }
 function setSidebar(open){
  state.collapsed=!open
  sidebar.inert=!open
  toggle.setAttribute('aria-expanded',String(open))
  screen.toggleAttribute('data-collapsed',!open)
 }
 function display(style){
  state.display=screen.dataset.display=style
  for(const button of displays)button.setAttribute('aria-pressed',String(button.dataset.display===style))
 }
 function layout(){
  if(root.dataset.phase!=='library')return
  recent.querySelector('h2').textContent=wide.matches?'快速打开':'最近使用'
  if(wide.matches){
   $('libraryBar').insertBefore($('openLocal'),$('commands'))
   $('recentShortcuts').append(recent)
  }else{
   $('libraryStatus').before($('openLocal'))
   $('libraryStatus').after(recent)
  }
  update()
  title()
 }
 function changed(){
  list.scrollTop=0
  update()
 }
 for(const button of groups)button.onclick=()=>{
  state.group=button.dataset.group
  state.query=search.value=''
  changed()
 }
 for(const button of displays)button.onclick=()=>display(button.dataset.display)
 search.oninput=()=>{state.query=search.value;changed()}
 toggle.onclick=()=>setSidebar(state.collapsed)
 setSidebar(!state.collapsed)
 display(state.display)
 layout()
 wide.addEventListener('change',layout,{signal})
 return {update,wide,rememberPosition,restorePosition}
}
