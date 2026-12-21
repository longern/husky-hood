// Mounted in both a ShadowRoot and the standalone document. Use the same
// controls in each layout so changing orientation never resets a tracker.
export function bindStage(root,$,signal){
 const canvas=$('viewport')
 const ui={settings,shot:0}
 function selectShot(number){
  for(const button of root.querySelectorAll('[data-shot]')){
   const selected=+button.dataset.shot===number
   button.classList.toggle('selected',selected)
   button.setAttribute('aria-pressed',String(selected))
  }
 }
 ui.selectShot=selectShot
 root.querySelectorAll('[data-shot]').forEach(el=>el.onclick=()=>{
  ui.shot=+el.dataset.shot
  selectShot(ui.shot)
  $('match').checked=false
  $('lensPanel').hidden=true
  ui.frame?.(ui.shot)
 })
 root.querySelectorAll('[data-bg]').forEach(el=>el.onclick=()=>{
  root.classList.remove('green','dark')
  if(el.dataset.bg)root.classList.add(el.dataset.bg)
  root.querySelectorAll('[data-bg]').forEach(e=>{
   e.classList.toggle('selected',el===e)
   e.setAttribute('aria-pressed',String(el===e))
  })
  ui.background?.(el.dataset.bg)
 })
 // These settings can change before the renderer or camera drivers exist.
 $('match').onchange=()=>{$('lensPanel').hidden=!$('match').checked}
 function hint(model,status,info,choice,points){
  const update=()=>{
   const extra=$(model).value===choice||$(model).value==='gnm'
   $(info).hidden=!extra
   $(status).textContent=extra?'开启摄像头后加载':points+' 个关键点'
  }
  $(model).onchange=update
  update()
 }
 hint('faceModel','faceStatus','glrInfo','glr',478)
 hint('bodyModel','bodyStatus','hmrInfo','hmr',33)
 ui.correction=()=>{
  $('driveInfo').textContent=$('enhanced').checked?'按姿势修正关节和吻部。关闭可对比基础绑定。':'仅使用基础绑定。其他软件的灯光和约束支持可能不同。'
 }
 $('enhanced').onchange=ui.correction
 ui.correction()
 const panel=$('panel'),prefs=$('prefs'),measures=$('measures')
 const wide=matchMedia('(min-width:761px) and (min-height:531px)')
 const signals=$('signals')
 function settings(open){
  panel.hidden=!open
  prefs.setAttribute('aria-expanded',String(open))
 }
 function details(open){
  measures.hidden=!open
  signals.setAttribute('aria-expanded',String(open))
 }
 function layout(){
  settings(wide.matches)
  details(wide.matches)
 }
 layout()
 wide.addEventListener('change',layout,{signal})
 signals.onclick=()=>details(measures.hidden)
 prefs.onclick=()=>settings(panel.hidden)
 $('panelClose').onclick=()=>{settings(false);prefs.focus({preventScroll:true})}
 const grip=$('grip')
 let drag
 grip.onpointerdown=e=>{
  grip.setPointerCapture(e.pointerId)
  drag=e.clientY
 }
 grip.onpointerup=e=>{if(e.clientY-drag>38)settings(false)}
 const tabs=Array.from(root.querySelectorAll('[role="tab"]'))
 function select(current){
  for(const tab of tabs){
   const selected=tab===current
   tab.tabIndex=selected?0:-1
   tab.setAttribute('aria-selected',String(selected))
   $(tab.getAttribute('aria-controls')).hidden=!selected
  }
  root.querySelector('.pages').scrollTop=0
 }
 tabs.forEach((tab,i)=>{
  tab.onclick=()=>select(tab)
  tab.onkeydown=e=>{
   const n={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[e.key]
   if(n===undefined)return
   e.preventDefault()
   const next=tabs[(n+tabs.length)%tabs.length]
   select(next)
   next.focus()
  }
 })
 function refresh(el){
  const value=el.valueAsNumber
  el.style.setProperty('--level',100*(value-el.min)/(el.max-el.min)+'%')
  const text=el.id==='gain'?Number(value.toFixed(2))+'×':el.id==='ease'?Math.round(value*100)+'%':value+'°'
  $(el.id+'Value').value=text
  el.setAttribute('aria-valuetext',text)
 }
 for(const el of root.querySelectorAll('input[type=range]')){
  refresh(el)
  el.oninput=()=>refresh(el)
 }
 $('defaults').onclick=()=>{
  for(const id of ['gain','ease']){
   const el=$(id)
   el.value=el.defaultValue
   refresh(el)
  }
 }
 function clean(on){
  root.classList.toggle('hide',on)
  root.getRootNode().host?.toggleAttribute('data-clean',on)
  if(!on)$('clean').focus({preventScroll:true})
 }
 $('clean').onclick=()=>clean(true)
 $('back').onclick=()=>clean(false)
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented)return
  if(root.classList.contains('hide')){e.preventDefault();clean(false)}
  else if(!panel.hidden&&!wide.matches){e.preventDefault();$('panelClose').click()}
 },{signal})
 let tap=-Infinity,origin
 canvas.addEventListener('pointerdown',e=>{
  origin=e.isPrimary&&e.target.tagName==='CANVAS'?e:null
 },{signal})
 canvas.addEventListener('pointerup',e=>{
  // Orbiting or pinching the preview should leave its controls in place.
  const start=origin
  origin=null
  if(start?.pointerId!==e.pointerId||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>8)return
  if(root.classList.contains('hide')){
   if(e.timeStamp-tap<330)clean(false)
   tap=e.timeStamp
  }else if(!wide.matches&&!panel.hidden)settings(false)
 },{signal})
 return ui
}
