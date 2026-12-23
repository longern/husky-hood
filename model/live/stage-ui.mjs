import {bindSettingsDrawer} from './settings-drawer.mjs'

// Mounted in both a ShadowRoot and the standalone document. Use the same
// controls in each layout so changing orientation never resets a tracker.
export function bindStage(root,$,signal){
 const canvas=$('viewport')
 const tree=root.getRootNode(),host=tree.host
 const ui={settings,shot:0}
 const presets=Array.from(root.querySelectorAll('[data-shot]'))
 let currentShot
 function selectShot(number){
  if(number===currentShot)return
  currentShot=number
  $('shotLabel').textContent=presets[number]?.title||'跟随'
  for(const button of presets){
   const selected=+button.dataset.shot===number
   button.classList.toggle('selected',selected)
   button.setAttribute('aria-pressed',String(selected))
  }
 }
 ui.selectShot=selectShot
 presets.forEach(el=>el.onclick=()=>{
  ui.shot=+el.dataset.shot
  selectShot(ui.shot)
  $('match').checked=false
  $('lensPanel').hidden=true
  ui.frame?.(ui.shot)
  if(ui.compact)closeFraming()
 })
 const backgrounds=root.querySelectorAll('[data-bg]')
 function setBackground(name){
  for(const button of backgrounds){
   const selected=button.dataset.bg===name
   if(button.dataset.bg)root.classList.toggle(button.dataset.bg,selected)
   button.classList.toggle('selected',selected)
   button.setAttribute('aria-pressed',String(selected))
  }
  // The app's back button lives outside the player shadow tree.
  if(host)host.dataset.scene=name
  ui.background?.(name)
 }
 backgrounds.forEach(button=>button.onclick=()=>{
  setBackground(button.dataset.bg)
 })
 // These settings can change before the renderer exists.
 $('match').onchange=()=>{$('lensPanel').hidden=!$('match').checked}
 ui.correction=()=>{
  $('driveInfo').textContent=$('enhanced').checked?'':'已切换到 VRM 基础绑定'
 }
 $('enhanced').onchange=ui.correction
 ui.correction()
 const panel=$('panel'),prefs=$('prefs'),measures=$('measures')
 const wide=matchMedia('(min-width:761px) and (min-height:531px)')
 const signals=$('signals'),mode=$('mode'),stats=$('stats')
 const zoom=$('zoomToggle'),options=$('framingOptions'),steps=$('zoomSteps')
 const tools=root.querySelector('.viewTools'),fullscreen=$('fullscreen'),hide=$('clean')
 const avatar=$('avatarToggle'),files=$('avatarControls')
 const actions=root.querySelector('.actions'),dock=$('dock'),zero=$('zero')
 const motion=$('motion'),characterMenu=avatar.closest('.character')
 const tips=bindHelp(root,$,signal)
 // WebKit can draw a keyboard ring when script restores focus after a tap.
 // Preserve focus for assistive technology and follow the last input type.
 let keyboard=true
 function focusControl(button){
  // dialog.close() may already have restored focus. Calling focus() on
  // that same button does not apply a change to focusVisible.
  if(button.matches(':focus')&&button.matches(':focus-visible')!==keyboard)button.blur()
  button.focus({preventScroll:true,focusVisible:keyboard})
 }
 const drawer=bindSettingsDrawer(root,$,settings,tips,focusControl,signal)
 let expanded=false,restorePanel,setup=false
 // Only one floating menu can own the toolbar. Desktop framing is inline.
 const menus=[avatar,$('accessoryToggle'),$('gestureToggle'),zoom]
 let activeMenu
 function dismiss(refocus=false){
  tips.close()
  if(!activeMenu)return
  const button=activeMenu
  activeMenu=null
  $(button.getAttribute('aria-controls')).hidden=true
  button.setAttribute('aria-expanded','false')
  if(refocus===true)focusControl(button)
 }
 function showMenu(button){
  dismiss()
  if(ui.compact){
   if(!panel.hidden)settings(false)
   details(false)
  }
  activeMenu=button
  $(button.getAttribute('aria-controls')).hidden=false
  button.setAttribute('aria-expanded','true')
 }
 for(const button of menus){
  button.onclick=()=>activeMenu===button?dismiss():showMenu(button)
 }
 function character(open){
  if(open)showMenu(avatar)
  else if(activeMenu===avatar)dismiss()
 }
 ui.character=character
 function closeFraming(){
  if(activeMenu===zoom)dismiss(true)
 }
 zero.addEventListener('click',closeFraming,{signal})
 const gestures=root.querySelectorAll('[data-gesture]')
 const tabletop=root.querySelector('[data-gesture=tabletop]')
 ui.allowTabletop=enabled=>{tabletop.hidden=!enabled}
 for(const button of gestures){
  button.onclick=()=>{
   ui.gesture?.(button.dataset.gesture)
   dismiss(true)
  }
 }
 motion.addEventListener('click',()=>dismiss(true),{signal})
 const none=root.querySelector('[data-hat=none]'),santa=root.querySelector('[data-hat=santa]')
 const harness=$('harness')
 ui.hat='none'
 ui.harness=false
 function accessories(hat,bands){
  const refit=ui.hat!==hat
  ui.hat=hat
  ui.harness=bands
  const empty=hat==='none'&&!bands
  none.setAttribute('aria-pressed',String(empty))
  santa.setAttribute('aria-pressed',String(hat==='santa'))
  harness.setAttribute('aria-pressed',String(bands))
  $('accessoryToggle').classList.toggle('equipped',!empty)
  if(refit)ui.refit?.()
 }
 none.onclick=()=>{accessories('none',false);dismiss(true)}
 santa.onclick=()=>{accessories(ui.hat==='santa'?'none':'santa',ui.harness);dismiss(true)}
 harness.onclick=()=>{accessories(ui.hat,!ui.harness);dismiss(true)}
 ui.allowHarness=enabled=>{
  harness.disabled=!enabled
  harness.title=enabled?'':'适用于内置哈士奇和柴犬'
  if(!enabled)accessories(ui.hat,false)
 }
 function outside(e){
  if(activeMenu&&!activeMenu.parentElement.contains(e.target))dismiss()
  if(!e.target.closest('.help,[role="tooltip"]'))tips.close()
 }
 root.addEventListener('pointerdown',e=>{keyboard=false;outside(e)},{signal})
 root.addEventListener('focusin',outside,{signal})
 window.addEventListener('resize',dismiss,{signal})
 function settings(open){
  tips.close()
  if(open&&ui.compact){
   dismiss()
   details(false)
  }
  if(ui.compact)drawer.show(open)
  else panel.hidden=!open
  prefs.setAttribute('aria-expanded',String(open))
 }
 function details(open){
  measures.hidden=!open&&(!setup||ui.compact)
  signals.setAttribute('aria-expanded',String(open))
  mode.disabled=!ui.compact||$('readout').hidden
  if(!mode.disabled){
   mode.setAttribute('aria-expanded',String(open))
   mode.setAttribute('aria-controls','measures')
  }else{
   mode.removeAttribute('aria-expanded')
   mode.removeAttribute('aria-controls')
  }
 }
 ui.cameraSetup=preparing=>{
  setup=preparing
  motionLabel()
  // Never expose the camera feed on a phone without an explicit tap.
  if(ui.compact)details(!$('readout').hidden&&!measures.hidden)
  else details(signals.getAttribute('aria-expanded')==='true'||!$('input').classList.contains('off'))
 }
 // A stream can open before the tracker or renderer is ready. Preserve
 // the rehearsal state if the user cancels during that handoff.
 let action=motion.dataset.state
 function motionLabel(state=action){
  action=state
  const shown=setup?'calibrate':state
  const label=shown==='calibrate'?'校准':shown==='pause'?'暂停演示':'继续演示'
  motion.disabled=setup||root.dataset.phase!=='ready'
  for(const button of gestures)button.disabled=root.dataset.phase!=='ready'
  motion.dataset.state=shown
  motion.title=motion.querySelector('span').textContent=label
  motion.setAttribute('aria-label',label)
  root.toggleAttribute('data-paused',state==='play')
 }
 ui.motionLabel=motionLabel
 motionLabel()
 function layout(){
  ui.compact=!wide.matches
  drawer.layout(ui.compact)
  dismiss()
  options.hidden=ui.compact
  // Share one set of buttons and one tracker. Only move lightweight controls
  // on a breakpoint change, never the live video or the renderer canvas.
  if(ui.compact){
   tools.append(prefs)
   actions.prepend(characterMenu)
   actions.append(zoom.parentElement)
   files.append(hide)
   options.append(steps,zero,fullscreen)
   measures.prepend(stats)
  }else{
   actions.prepend(zoom.parentElement)
   steps.append(zero)
   dock.append(prefs)
   tools.prepend(characterMenu)
   tools.append(steps,hide,fullscreen)
   signals.prepend(stats)
  }
  avatar.setAttribute('aria-label',ui.compact?'角色与更多操作':'角色')
  avatar.title=ui.compact?'角色与更多操作':'角色 · 打开或下载 VRM'
  files.setAttribute('aria-label',ui.compact?'更多操作':'角色文件')
  if(!expanded)settings(wide.matches)
  details(wide.matches)
 }
 layout()
 wide.addEventListener('change',layout,{signal})
 signals.onclick=()=>details(measures.hidden)
 mode.onclick=()=>{
  if(!panel.hidden)settings(false)
  details(measures.hidden)
 }
 prefs.onclick=()=>settings(panel.hidden)
 $('panelClose').onclick=()=>{settings(false);if(!ui.compact)focusControl(prefs)}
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
 // Expand the existing stage, never the modal dialog or canvas alone.
 // The same layout is an in-page fallback on phones without Fullscreen API.
 const native=()=>tree.fullscreenElement===root||tree.webkitFullscreenElement===root
 function expand(on){
  if(expanded===on||signal.aborted)return
  dismiss(true)
  expanded=on
  if(on)restorePanel=!panel.hidden
  settings(!on&&restorePanel)
  root.classList.toggle('expanded',on)
  host?.toggleAttribute('data-expanded',on)
  fullscreen.setAttribute('aria-pressed',String(on))
  const label=on?'退出全屏':'全屏'
  fullscreen.title=fullscreen.querySelector('span').textContent=label
  fullscreen.setAttribute('aria-label',label)
 }
 async function exit(){
  if(native()){
   try{
    const end=document.exitFullscreen||document.webkitExitFullscreen
    await end.call(document)
   }catch{
    if(native())return
   }
  }
  expand(false)
 }
 fullscreen.onclick=async()=>{
  if(expanded)return exit()
  const request=root.requestFullscreen||root.webkitRequestFullscreen
  expand(true)
  if(request){
   try{await request.call(root)}
   catch{ /* Browser policy may allow in-page expansion only. */ }
  }
 }
 function fullscreenChanged(){
  if(!native()&&expanded){
   if(root.classList.contains('hide'))clean(false)
   expand(false)
  }
 }
 document.addEventListener('fullscreenchange',fullscreenChanged,{signal})
 document.addEventListener('webkitfullscreenchange',fullscreenChanged,{signal})
 signal.addEventListener('abort',()=>{
  host?.removeAttribute('data-expanded')
  host?.removeAttribute('data-clean')
  host?.removeAttribute('data-scene')
 },{once:true})
 const back=$('back')
 let backTimer,backFrame
 function cancelHide(){
  cancelAnimationFrame(backFrame)
  clearTimeout(backTimer)
 }
 function hideBack(){
  cancelHide()
  back.classList.remove('visible')
 }
 // Count from the next paint. A busy renderer may not present the
 // button immediately, and a press in progress must remain actionable.
 function scheduleHide(){
  cancelHide()
  backFrame=requestAnimationFrame(()=>{backTimer=setTimeout(hideBack,5000)})
 }
 back.onpointerdown=cancelHide
 back.onpointercancel=back.onpointerup=scheduleHide
 signal.addEventListener('abort',hideBack,{once:true})
 function clean(on){
  hideBack()
  dismiss()
  root.classList.toggle('hide',on)
  host?.toggleAttribute('data-clean',on)
  if(!on)focusControl(ui.compact?avatar:hide)
 }
 hide.onclick=()=>clean(true)
 back.onclick=()=>clean(false)
 document.addEventListener('keydown',e=>{
  keyboard=true
  if(e.key!=='Escape'||e.defaultPrevented)return
  if(tips.close()){e.preventDefault()}
  else if(activeMenu){e.preventDefault();dismiss(true)}
  else if(root.classList.contains('hide')){e.preventDefault();clean(false)}
  else if(ui.compact&&!measures.hidden){e.preventDefault();details(false);focusControl(mode)}
  else if(!panel.hidden&&!wide.matches){e.preventDefault();$('panelClose').click()}
  else if(expanded){e.preventDefault();exit()}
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
   if(e.timeStamp-tap<330){
    tap=-Infinity
    clean(false)
   }else{
    tap=e.timeStamp
    hideBack()
    back.classList.add('visible')
    scheduleHide()
   }
  }
 },{signal})
 bindAutoHide(root,signal,()=>ui.compact&&expanded&&!root.classList.contains('hide')
  &&root.dataset.phase==='ready'&&!['requesting','setup','error'].includes(root.dataset.camera)
  &&panel.hidden&&!activeMenu&&measures.hidden)
 return ui
}

// Auto-hide only the chrome. Keep the camera framing and gesture surface fixed.
// Explicit clean output is independent and never wakes on ordinary interaction.
function bindAutoHide(root,signal,canHide){
 let timer,frame
 const pointers=new Set()
 function cancel(){
  cancelAnimationFrame(frame)
  clearTimeout(timer)
 }
 function wake(){
  cancel()
  root.classList.remove('idle')
  if(!pointers.size&&canHide()){
   // Give the controls a chance to paint before counting their visible time.
   frame=requestAnimationFrame(()=>{
    timer=setTimeout(()=>{
     if(canHide()&&!root.querySelector('.ui :focus-visible'))root.classList.add('idle')
    },3000)
   })
  }
 }
 root.addEventListener('pointerdown',e=>{pointers.add(e.pointerId);wake()},{signal})
 function release(e){
  if(pointers.delete(e.pointerId))wake()
 }
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,release,{signal})
 root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons)wake()},{signal})
 document.addEventListener('keydown',wake,{signal})
 // Closing a menu, a change of orientation, or a camera handoff can start
 // an idle interval without a pointer event.
 const observer=new MutationObserver(wake)
 observer.observe(root,{attributes:true,attributeFilter:['data-phase','data-camera']})
 for(const id of ['panel','avatarControls','accessoryMenu','gestureMenu','framingOptions','measures','fullscreen','zoomToggle']){
  observer.observe(root.querySelector('#'+id),{attributes:true,attributeFilter:['hidden','aria-pressed','aria-expanded']})
 }
 signal.addEventListener('abort',()=>{cancel();observer.disconnect()},{once:true})
}

// A tooltip can extend beyond the scrolling inspector, including when the
// inspector is a bottom sheet. Limit it to the stage and dismiss on scroll.
function bindHelp(root,$,signal){
 let current,hover=false
 function close(){
  if(!current)return false
  current.hidden=true
  current=null
  hover=false
  return true
 }
 const buttons=Array.from(root.querySelectorAll('.help'))
 for(const button of buttons){
  const tip=$(button.getAttribute('aria-describedby'))
  function show(){
   close()
   current=tip
   tip.hidden=false
   const box=button.getBoundingClientRect(),panel=$('panel').getBoundingClientRect()
   const center=box.left+box.width/2
   const x=Math.max(panel.left+12,Math.min(center-tip.offsetWidth/2,panel.right-12-tip.offsetWidth))
   tip.style.setProperty('--arrow',center-x-4+'px')
   // Leave adjacent help buttons reachable without an extra tap.
   const above=box.top-tip.offsetHeight-6,below=box.bottom+6
   const blocksHelp=buttons.some(other=>{
    const r=other.getBoundingClientRect()
    return r.width&&r.bottom>above&&r.bottom<box.top
   })
   const down=above<10||(blocksHelp&&below+tip.offsetHeight<panel.bottom)
   tip.toggleAttribute('data-below',down)
   tip.style.left=x+'px'
   tip.style.top=(down?below:above)+'px'
  }
  button.onpointerenter=e=>{
   if(e.pointerType==='mouse'){show();hover=true}
  }
  button.onpointerleave=e=>{
   if(e.pointerType==='mouse'&&current===tip&&!button.matches(':focus-visible'))close()
  }
  button.onfocus=()=>{if(button.matches(':focus-visible')&&current!==tip)show()}
  button.onblur=()=>{if(current===tip)close()}
  button.onclick=()=>{
   if(current!==tip)show()
   else if(!hover)close()
  }
 }
 root.querySelector('.pages').addEventListener('scroll',close,{signal})
 return {close}
}
