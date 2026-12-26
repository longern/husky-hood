import {modalMotion} from './dialog-motion.mjs'
// Keep the renderer mounted. Only deliberate exit gestures may expose the
// operator's controls. Camera tracking continues, never the raw preview.
export function cleanOutput(root,$,signal,onChange){
 const host=root.getRootNode().host
 const prompt=$('cleanPrompt'),viewport=$('viewport')
 let tap,press
 function clean(on){
  press=tap=null
  root.classList.toggle('hide',on)
  host?.toggleAttribute('data-clean',on)
  onChange(on)
 }
 const modal=modalMotion(prompt,signal)
 const cancel=()=>modal.close(()=>onChange(false))
 $('clean').onclick=()=>modal.show()
 prompt.oncancel=e=>{e.preventDefault();cancel()}
 $('cleanCancel').onclick=cancel
 $('cleanStart').onclick=()=>modal.close(()=>clean(true))
 $('back').onclick=()=>clean(false)
 // Use the system's double-click interval for mice. Mobile browsers
 // don't consistently synthesize a dblclick for two touch sequences.
 viewport.addEventListener('dblclick',e=>{
  if(root.classList.contains('hide')&&e.button===0)clean(false)
 },{signal})
 const near=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)<18
 viewport.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||!root.classList.contains('hide'))return
  if(!e.isPrimary||e.button!==0){tap=press=null;return}
  press=e
 },{signal})
 viewport.addEventListener('pointermove',e=>{
  if(press&&!near(press,e))tap=press=null
 },{signal})
 viewport.addEventListener('pointercancel',()=>{tap=press=null},{signal})
 viewport.addEventListener('pointerup',e=>{
  if(!press)return
  const start=press
  press=null
  if(start.pointerId!==e.pointerId||e.timeStamp-start.timeStamp>450||!near(start,e)){
   tap=null
   return
  }
  if(tap&&near(tap,e)&&tap.pointerType===e.pointerType&&e.timeStamp-tap.timeStamp<400)clean(false)
  else tap=e
 },{signal})
 return clean
}
