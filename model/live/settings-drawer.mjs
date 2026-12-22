// The same controls live in a desktop sidebar or a modal bottom sheet.
// Keep the native dialog in the top layer until the slide-out has finished.
export function bindSettingsDrawer(root,$,settings,tips,signal){
 const drawer=$('settingsDrawer'),panel=$('panel'),edge=$('settingsEdge')
 const prefs=$('prefs'),title=panel.querySelector('.panelTitle')
 let drag
 function resetDrag(){
  drag=null
  drawer.removeAttribute('data-dragging')
  drawer.style.removeProperty('--slide')
  drawer.style.removeProperty('--shade-opacity')
 }
 function layout(compact){
  resetDrag()
  drawer.close()
  panel.inert=false
  if(compact){
   drawer.append(panel)
   prefs.setAttribute('aria-haspopup','dialog')
  }else{
   root.append(panel)
   prefs.removeAttribute('aria-haspopup')
  }
 }
 function show(open){
  if(open){
   if(!drawer.open){
    panel.inert=true
    drawer.showModal()
    // Establish the offscreen starting style, including on older WebKit.
    panel.getBoundingClientRect()
   }
   panel.hidden=panel.inert=false
   if(!drag)$('panelClose').focus({preventScroll:true})
  }else{
   panel.hidden=true
   if(!drawer.open)return
   panel.inert=true
   Promise.allSettled(panel.getAnimations().map(a=>a.finished)).then(()=>{
    if(!panel.hidden||!drawer.open||signal.aborted)return
    drawer.close()
    prefs.focus({preventScroll:true})
   })
  }
 }
 drawer.onclick=e=>{if(e.target===drawer)settings(false)}
 drawer.oncancel=e=>{e.preventDefault();settings(false)}
 signal.addEventListener('abort',()=>drawer.close(),{once:true})

 // Only claim vertical gestures on the pull area or the bottom edge.
 // Range inputs, switches and the scrollable pages keep native touch input.
 function start(e){
  if(drag||!e.isPrimary||e.button!==0||e.target.closest('button'))return
  const opening=e.currentTarget===edge
  if(!opening&&panel.hidden)return
  e.currentTarget.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,opening,x:e.clientX,y:e.clientY,last:e.clientY,time:e.timeStamp,speed:0}
 }
 function move(e){
  if(e.pointerId!==drag?.id)return
  const d=drag,dy=e.clientY-d.y
  if(!d.height){
   if(Math.abs(dy)<6)return
   if(Math.abs(e.clientX-d.x)>Math.abs(dy)||d.opening!==(dy<0)){drag=null;return}
   tips.close()
   drawer.setAttribute('data-dragging','')
   if(d.opening)settings(true)
   d.height=panel.offsetHeight
  }
  const elapsed=e.timeStamp-d.time
  if(elapsed>0)d.speed=.4*d.speed+.6*(e.clientY-d.last)/elapsed
  d.last=e.clientY
  d.time=e.timeStamp
  d.offset=Math.min(d.height,Math.max(0,(d.opening?d.height:0)+dy))
  drawer.style.setProperty('--slide','translateY('+d.offset+'px)')
  drawer.style.setProperty('--shade-opacity',String(.32*(1-d.offset/d.height)))
 }
 function finish(e){
  if(e.pointerId!==drag?.id)return
  const d=drag
  resetDrag()
  if(!d.height)return
  // A slow drag must travel halfway. A quick flick can settle either way.
  const speed=e.timeStamp-d.time<90?d.speed:0
  const open=e.type!=='pointerup'?!d.opening:
   Math.abs(speed)>.45?speed<0:d.offset<d.height*.5
  settings(open)
 }
 for(const area of [edge,$('grip'),title]){
  area.onpointerdown=start
  area.onpointermove=move
  area.onpointerup=area.onpointercancel=area.onlostpointercapture=finish
 }
 return {layout,show}
}
