import {maxMotionBytes} from './avatar-profile.mjs'
import motions from '../../docs/motions/catalog.json' with {type:'json'}
import {desktopCommands} from './desktop-commands.mjs'
import {modalMotion,swipeDismiss} from './dialog-motion.mjs'
import {cleanOutput} from './clean-output.mjs'
import {bindSettingsDrawer} from './settings-drawer.mjs'
import {trackingUI} from './tracking-ui.mjs'

// Mounted in both a ShadowRoot and the standalone document. Use the same
// controls in each layout so changing orientation never resets a tracker.
export function bindStage(root,$,signal){
 const tree=root.getRootNode(),host=tree.host
 const inLibrary=()=>root.dataset.phase==='library'
 const hint=$('stageHint')
 let hintTimer
 function showHint(text){
  if(signal.aborted||root.classList.contains('hide'))return
  clearTimeout(hintTimer)
  hint.textContent=text
  hint.setAttribute('aria-hidden','false')
  hintTimer=setTimeout(()=>{hint.setAttribute('aria-hidden','true')},2000)
 }
 signal.addEventListener('abort',()=>clearTimeout(hintTimer),{once:true})
 const ui={hint:showHint,settings,shot:0,baseMotion:'demo',tracking:trackingUI(root,$,signal)}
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
 const signals=$('signals'),mode=$('mode'),more=$('moreStats')
 const zoom=$('zoomToggle'),options=$('framingOptions'),steps=$('zoomSteps')
 const tools=root.querySelector('.viewTools'),fullscreen=$('fullscreen'),hide=$('clean')
 const avatar=$('avatarToggle'),files=$('avatarControls')
 ui.identity=(label,portrait)=>{
  if(activeMenu===commandToggle)dismiss()
  const save=$('downloadVRM')
  save.title='下载'+label+'的 VRM 文件'
  save.setAttribute('aria-label',save.title)
  $('currentName').textContent=label
  const slot=avatar.querySelector('.avatarIcon')
  slot.querySelector('img')?.remove()
  if(portrait){
   const image=new Image()
   image.alt=''
   image.onerror=()=>image.remove()
   image.src=portrait
   slot.prepend(image)
  }
 }
 const sheet=$('avatarSheet'),picker=modalMotion(sheet,signal)
 const closePicker=()=>{if(activeMenu===avatar)dismiss(true)}
 sheet.oncancel=e=>{e.preventDefault();closePicker()}
 sheet.onclick=e=>{if(e.target===sheet)closePicker()}
 $('closeAvatars').onclick=closePicker
 swipeDismiss($('avatarGrip'),closePicker)
 const actions=root.querySelector('.actions'),zero=$('zero')
 const characterMenu=avatar.closest('.character')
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
 const commands=$('commands'),commandToggle=$('commandToggle')
 const menus=[avatar,$('accessoryToggle'),$('gestureToggle'),zoom,commandToggle]
 let activeMenu
 function dismiss(refocus=false){
  tips.close()
  if(!activeMenu)return
  const button=activeMenu
  activeMenu=null
  button.setAttribute('aria-expanded','false')
  if(button===avatar&&sheet.open){
   picker.close(()=>{
    files.hidden=true
    if(refocus===true)focusControl(avatar)
   })
   return
  }
  $(button.getAttribute('aria-controls')).hidden=true
  if(refocus===true)focusControl(button)
 }
 function showMenu(button){
  if(button===activeMenu)return
  dismiss()
  if(button===commandToggle)populate()
  if(ui.compact){
   if(!panel.hidden)settings(false)
   details(false)
  }
  activeMenu=button
  $(button.getAttribute('aria-controls')).hidden=false
  button.setAttribute('aria-expanded','true')
  if(ui.compact&&button===avatar){
   files.scrollTop=0
   picker.show()
  }
 }
 for(const button of menus){
  button.onclick=()=>activeMenu===button?dismiss():showMenu(button)
 }
 const populate=desktopCommands(root,$,signal,showMenu,dismiss)
 function character(open){
  if(open)showMenu(avatar)
  else if(activeMenu===avatar)dismiss()
 }
 ui.character=character
 function closeFraming(){
  if(activeMenu===zoom)dismiss(true)
 }
 zero.addEventListener('click',closeFraming,{signal})
 const menu=$('gestureMenu')
 // The catalogue defines order, label and group. Keep only the glyphs
 // in the template, with a play icon as fallback for new entries.
 const glyphs=new Map([...menu.querySelector('template').content.querySelectorAll('svg')].map(icon=>[icon.dataset.icon,icon]))
 const groups=menu.querySelectorAll('[role=group]')
 for(const [id,clip] of Object.entries({live:{play:'base',label:'实时追踪'},...motions})){
  const button=document.createElement('button')
  button.dataset[clip.play==='base'?'baseMotion':'gesture']=id
  const once=clip.play==='once'
  if(!once)button.setAttribute('aria-pressed','false')
  button.append((glyphs.get(id)??glyphs.get('demo')).cloneNode(true),clip.label)
  groups[once?0:clip.play==='loop'?2:1].append(button)
 }
 const open=$('importMotion'),file=$('motionFile')
 open.onclick=()=>file.click()
 file.onchange=()=>{
  const chosen=file.files[0]
  file.value=''
  if(!chosen)return
  dismiss(true)
  if(chosen.size>maxMotionBytes)return showHint('动作文件过大，最大 16 MB')
  ui.gesture?.(null,chosen)
 }
 const gestures=menu.querySelectorAll('[data-gesture]')
 for(const button of gestures){
  button.onclick=()=>{
   ui.gesture?.(button.dataset.gesture)
   dismiss(true)
  }
 }
 const modes=$('gestureMenu').querySelectorAll('[data-base-motion]')
 for(const button of modes){
  button.onclick=()=>{
   if(button.dataset.baseMotion!=='live'){
    ui.baseMotion=button.dataset.baseMotion
    ui.selectBase?.(ui.baseMotion)
   }
   ui.gesture?.(null)
   updateActions()
   dismiss(true)
  }
 }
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
  harness.title=enabled?'':'当前角色未提供束带适配'
  if(!enabled)accessories(ui.hat,false)
 }
 function outside(e){
  if(activeMenu&&!activeMenu.parentElement.contains(e.target)&&!sheet.contains(e.target))dismiss()
  if(e.type==='pointerdown'&&ui.compact&&!measures.hidden&&!measures.contains(e.target)&&!mode.contains(e.target))details(false)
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
  if(open&&panel.hidden)models(false,false)
  if(ui.compact)drawer.show(open)
  else{
   // Change the GPU surface size only once. Let the compositor move the
   // already framed preview while the inspector opens or closes.
   const stage=$('viewport')
   const animate=panel.hidden===open&&!inLibrary()&&!expanded&&!root.classList.contains('expanded')
     &&root.dataset.phase==='ready'&&matchMedia('(prefers-reduced-motion:no-preference)').matches
   const before=animate?stage.getBoundingClientRect().width:0
   panel.hidden=!open
   if(animate){
    const shift=(before-stage.getBoundingClientRect().width)/2
    const canvas=stage.querySelector('canvas')
    if(shift&&canvas)canvas.animate([{translate:shift+'px 0'},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.2,.7,.25,1)'})
   }
  }
  prefs.setAttribute('aria-expanded',String(open))
 }
 function cameraPreview(open){
  $('monitorBody').scrollTop=0
  $('input').classList.toggle('off',!open)
  $('input').setAttribute('aria-hidden',String(!open))
  $('self').querySelector('span').textContent=open?'隐藏摄像头':'查看摄像头'
  $('self').setAttribute('aria-expanded',String(open))
 }
 $('self').onclick=()=>cameraPreview($('input').classList.contains('off'))
 function metrics(open){
  $('monitorBody').scrollTop=0
  $('metrics').hidden=!open
  more.textContent=open?'收起数据':'详细数据'
  more.setAttribute('aria-expanded',String(open))
  if(!open&&!$('gnmView').hidden)$('inspect3d').click()
 }
 more.onclick=()=>{
  const data=$('metrics')
  metrics(data.hidden)
  // A short landscape screen may fit just the video. Bring the requested
  // content into view without scrolling the actions out of reach.
  if(!data.hidden)$('monitorBody').scrollTop=data.offsetTop
 }
 function details(open){
  open=open&&!$('readout').hidden
  if(!open){
   cameraPreview(false)
   measures.scrollTop=0
  }
  measures.hidden=!open
  metrics(open&&!setup&&(!ui.compact||more.getAttribute('aria-expanded')==='true'))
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
 ui.cameraState=phase=>{
  ui.tracking.camera(phase)
  setup=phase==='setup'
  updateActions()
  details(!ui.compact||!measures.hidden)
 }
 // Live tracking temporarily takes the place of the selected base motion.
 function updateActions(){
  const live=root.dataset.camera==='tracking'
  const current=live?'live':ui.baseMotion
  const id=root.dataset.gesture
  const disabled=root.dataset.phase!=='ready'
  open.disabled=disabled
  open.classList.toggle('playing',!!id?.startsWith('local-'))
  $('gestureToggle').classList.toggle('playing',!!id)
  for(const button of gestures){
   const active=button.dataset.gesture===id
   button.disabled=disabled
   button.classList.toggle('playing',active)
   if(button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed',String(active))
  }
  for(const button of modes){
   button.disabled=disabled
   const mode=button.dataset.baseMotion
   button.hidden=setup||(mode==='live')!==live
   button.setAttribute('aria-pressed',String(!id&&mode===current))
  }
  root.toggleAttribute('data-standing',!id&&current==='stand')
  ui.tracking.update()
 }
 ui.updateActions=updateActions
 updateActions()
 function layout(){
  ui.compact=!wide.matches
  drawer.layout(ui.compact)
  dismiss()
  options.hidden=ui.compact
  // Share one set of buttons and one tracker. Only move lightweight controls
  // on a breakpoint change, never the live video or the renderer canvas.
  if(sheet.open)sheet.close()
  files.hidden=true
  if(ui.compact){
   root.append(sheet)
   sheet.append(files)
   avatar.setAttribute('aria-haspopup','dialog')
   tools.append(commands,prefs)
   actions.prepend(characterMenu)
   actions.append(zoom.parentElement)
   options.append(steps,zero,fullscreen,hide)
  }else{
   characterMenu.append(files)
   avatar.removeAttribute('aria-haspopup')
   steps.append(zero)
   tools.prepend(characterMenu,zoom.parentElement)
   tools.append(steps,hide,fullscreen,commands,prefs)
  }
  avatar.setAttribute('aria-label','角色')
  for(const [button,key] of [[fullscreen,'F'],[prefs,'I'],...presets.map((el,i)=>[el,String(i+1)])]){
   if(ui.compact||inLibrary()&&button!==prefs)button.removeAttribute('aria-keyshortcuts')
   else button.setAttribute('aria-keyshortcuts',key)
  }
  avatar.title='角色 · 打开或下载 VRM'
  if(inLibrary())$('libraryBar').append(commands,prefs)
  prefs.title=ui.compact?'动捕设置':'显示或隐藏动捕设置'
  if(!expanded)settings(!inLibrary()&&wide.matches)
  details(wide.matches)
 }
 ui.enterStage=()=>{
  $('libraryScreen').hidden=true
  layout()
  $('stageBack').focus({preventScroll:true,focusVisible:false})
 }
 layout()
 wide.addEventListener('change',layout,{signal})
 signals.onclick=()=>details(measures.hidden)
 mode.onclick=()=>{
  dismiss()
  if(!panel.hidden)settings(false)
  details(measures.hidden)
 }
 $('trackingStatus').onclick=()=>{
  if(ui.compact)settings(false)
  details(true)
 }
 for(const button of [$('quickCalibrate'),$('settingsCalibrate'),$('monitorCalibrate')]){
  button.onclick=()=>{
   if(ui.compact&&!panel.hidden)settings(false)
   details(false)
   ui.calibrate?.()
  }
 }
 function models(open,focus=true){
  tips.close()
  $('models').hidden=$('modelsBack').hidden=!open
  $('trackingMain').hidden=root.querySelector('[role="tablist"]').hidden=open
  $('settingsTitle').textContent=open?'模型与性能':'动捕设置'
  root.querySelector('.pages').scrollTop=0
  if(focus)focusControl($(open?'modelsBack':'modelsOpen'))
 }
 $('modelsOpen').onclick=()=>models(true)
 $('modelsBack').onclick=()=>models(false)
 $('faceOnly').onchange=()=>{
  const only=$('faceOnly').checked
  if(only&&$('match').checked){
   $('match').checked=false
   $('match').dispatchEvent(new Event('change'))
  }
  for(const id of ['arms','hands','legs','bodyModel','match'])$(id).disabled=only
  $('faceOnlyHint').hidden=!only
  $('shoulderLine').hidden=only
  $('bd').parentElement.hidden=only
  ui.tracking.update()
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
  if(!root.classList.contains('hide'))showHint(on?'已进入全屏':'已退出全屏')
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
 hide.addEventListener('click',()=>details(false),{signal})
 const clean=cleanOutput(root,$,signal,on=>{
  dismiss()
  details(false)
  hint.setAttribute('aria-hidden','true')
  if(on)focusControl($('back'))
  else focusControl(ui.compact?zoom:hide)
 })
 document.addEventListener('keydown',e=>{
  keyboard=true
  if(e.defaultPrevented||$('cleanPrompt').open||$('avatarActions').open)return
  if(e.key!=='Escape')return
  if(tips.close()){e.preventDefault()}
  else if(activeMenu){e.preventDefault();dismiss(true)}
  else if(root.classList.contains('hide')){e.preventDefault();clean(false)}
  else if(ui.compact&&!measures.hidden){e.preventDefault();details(false);focusControl(mode)}
  else if(!panel.hidden&&!$('models').hidden){e.preventDefault();models(false)}
  else if(!panel.hidden&&!wide.matches){e.preventDefault();$('panelClose').click()}
  else if(expanded){e.preventDefault();exit()}
  else if(!inLibrary()){e.preventDefault();ui.back()}
  else if(!panel.hidden){e.preventDefault();settings(false)}
 },{signal})
 bindAutoHide(root,signal,()=>ui.compact&&expanded&&!root.classList.contains('hide')
  &&!avatar.hasAttribute('aria-busy')
  &&root.dataset.phase==='ready'&&!['requesting','setup','error'].includes(root.dataset.camera)
  &&panel.hidden&&!activeMenu&&measures.hidden&&$('guide').hidden&&!$('cleanPrompt').open)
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
 observer.observe(root.querySelector('#avatarToggle'),{attributes:true,attributeFilter:['aria-busy']})
 for(const id of ['panel','avatarControls','accessoryMenu','gestureMenu','framingOptions','measures','guide','fullscreen','zoomToggle']){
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
