// The picker and its trigger display the same transfer. CSS hands it off
// between icons, without restarting the download when a menu closes.
function ring(target){
 const slot=target.querySelector('.avatarIcon')??target
 const existing=slot.querySelector('.loadRing')
 if(existing)return existing
 const meter=document.createElement('i')
 meter.className='loadRing'
 meter.setAttribute('aria-hidden','true')
 meter.innerHTML=`<svg class="ringGlyph" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
  <circle class="rail" cx="16" cy="16" r="13"/>
  <circle class="amount" cx="16" cy="16" r="13" pathLength="100" stroke-dasharray="100"/>
  <circle class="spin" cx="16" cy="16" r="13" pathLength="100" stroke-dasharray="30 70"/>
  <path class="retry" d="M7 14a9.3 9.3 0 1 1 1.4 7M7 7v7h7" stroke-linejoin="round"/>
 </svg>`
 slot.append(meter)
 return meter
}

export function loadRing(target,signal,mirror){
 const controls=mirror?[target,mirror]:[target]
 const meters=controls.map(ring)
 let frame,percent
 function state(next){
  if(frame!=null)cancelAnimationFrame(frame)
  frame=undefined
  // A retry must not animate backwards from the last transfer's arc.
  if(next==='busy'&&!target.hasAttribute('aria-busy')){
   for(const meter of meters)meter.style.removeProperty('--remaining')
  }
  for(const control of controls){
   if(next)control.dataset.load=next
   else delete control.dataset.load
   if(next==='busy'||next==='transfer')control.setAttribute('aria-busy','true')
   else control.removeAttribute('aria-busy')
  }
  if(next==='retry')target.setAttribute('aria-description','操作失败，轻点重试')
  else target.removeAttribute('aria-description')
  if(next!=='transfer')target.removeAttribute('aria-valuenow')
 }
 function update(n,cached){
  // A cache read is usually shorter than the appearance delay.
  if(cached||signal.aborted)return
  percent=n
  if(frame==null)frame=requestAnimationFrame(()=>{
   frame=undefined
   if(target.dataset.load!=='transfer')state('transfer')
   for(const meter of meters)meter.style.setProperty('--remaining',100-percent)
   if(target.getAttribute('role')==='progressbar')target.setAttribute('aria-valuenow',percent)
  })
 }
 signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true})
 return {update,busy:()=>state('busy'),finish:()=>state(),fail:()=>state('retry')}
}
