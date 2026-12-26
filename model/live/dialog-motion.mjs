// Keep the dialog in the top layer during dismissal, including its backdrop.
// The transition is reversible. With reduced motion there's nothing to await.
export function modalMotion(dialog,signal){
 let token=0
 function show(){
  token++
  if(!dialog.open){
   dialog.dataset.closed=''
   dialog.showModal()
   dialog.getBoundingClientRect()
  }
  delete dialog.dataset.closed
 }
 async function close(done){
  const current=++token
  dialog.dataset.closed=''
  await Promise.allSettled(dialog.getAnimations().map(a=>a.finished))
  if(current!==token||signal.aborted)return
  dialog.close()
  done?.()
  return true
 }
 signal.addEventListener('abort',()=>{token++;dialog.close()},{once:true})
 return {show,close}
}

export function swipeDismiss(grip,close){
 const sheet=grip.parentElement
 let drag
 grip.onpointerdown=e=>{
  if(e.button||!e.isPrimary||e.target.closest('button'))return
  drag={id:e.pointerId,y:e.clientY,time:e.timeStamp,height:sheet.offsetHeight}
  grip.setPointerCapture(e.pointerId)
 }
 grip.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return
  const offset=Math.max(0,e.clientY-drag.y)
  sheet.style.setProperty('--pull',offset+'px')
  sheet.dataset.dragging=''
 }
 const finish=e=>{
  if(e.pointerId!==drag?.id)return
  const dy=e.clientY-drag.y
  const flick=dy>35&&dy/(e.timeStamp-drag.time)>.45
  sheet.style.removeProperty('--pull')
  delete sheet.dataset.dragging
  if(e.type==='pointerup'&&(flick||dy>drag.height*.32))close()
  drag=null
 }
 grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=finish
}
