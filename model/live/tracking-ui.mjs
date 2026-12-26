// The title describes the camera session. A separate, short-lived prompt
// can report errors or offer calibration without displacing the status button.
export function trackingUI(root,$,signal){
 const mode=$('mode'),title=$('stateTitle'),status=$('settingsStatus')
 const guide=$('guide'),message=$('msg'),quick=$('quickCalibrate')
 const faceOnly=$('faceOnly'),match=$('match')
 const settings=$('settingsCalibrate'),monitor=$('monitorCalibrate')
 const fd=$('fd'),bd=$('bd'),bodyState=$('bodyState')
 const faceRate=$('faceRate'),renderRate=$('renderRate')
 let calibrated=false,face=false,body=false,notice='',timer,grace,missingSince=0
 let faceFPS,phase='',lastCondition='',source=''
 let faceAt=0,bodyAt=0
 const issues={
  loading:['面捕准备中','加载中'],
  slow:['面捕延迟','延迟过高'],
  error:['面捕不可用','不可用']
 }
 function set(el,text){
  if(el.textContent!==text)el.textContent=text
 }
 function update(){
  const tracking=phase==='tracking'
  const missingBody=tracking&&!faceOnly.checked&&!body
  const canCalibrate=tracking&&!source&&face&&!(match.checked&&missingBody)
  const text=phase==='requesting'?'等待授权':phase==='setup'?'准备中':
   phase==='error'?'摄像头不可用':!tracking?'未开启':
   source?issues[source][0]:
   !face?(body?'仅身体':'等待入镜'):
   !calibrated&&canCalibrate?'待校准':missingBody?'仅面部':'追踪中'
  set(status,text)
  set(title,phase?text:root.hasAttribute('data-paused')?'演示已暂停':'动作演示中')
  set(bodyState,faceOnly.checked?'已关闭':body?'已识别':root.dataset.bodyModel?'双肩未入镜':'准备中')
  set(faceRate,source?issues[source][1]:face?faceFPS||'已识别':'未入镜')
  monitor.disabled=settings.disabled=!tracking||!!source
  const action=calibrated?'重新校准':'校准'
  set(monitor.querySelector('span'),action)
  set(settings.querySelector('span'),action)
  let hint=notice
  if(!hint&&tracking&&!source){
   if(!calibrated&&canCalibrate)hint='正视镜头，双唇轻闭'
   else if(readyToPrompt())hint=!face?'请正视镜头':missingBody?'请露出双肩':''
  }
  const offer=!calibrated&&canCalibrate&&!notice
  quick.hidden=!offer
  // Keep the last text in place until the prompt has faded out.
  if(hint)set(message,hint)
  guide.hidden=!hint
 }
 // Avoid flashing a warning on a single missed frame. A persistent loss
 // stays in the title after the instruction has disappeared.
 function readyToPrompt(){
  const age=performance.now()-missingSince
  return !!missingSince&&age>=850&&age<4800
 }
 function sample(hasFace,hasBody){
  // Debounce the UI only. Calibration still checks the actual current frame.
  const now=performance.now()
  if(hasFace)faceAt=now
  if(hasBody)bodyAt=now
  hasFace=!source&&(hasFace||face&&now-faceAt<460)
  hasBody=!faceOnly.checked&&(hasBody||body&&now-bodyAt<460)
  // Give the shoulder hint its own time window after initial face calibration.
  const needsBody=!faceOnly.checked&&!hasBody&&root.dataset.bodyModel&&(calibrated||match.checked)
  const condition=source?'':!hasFace?'face':needsBody?'shoulders':''
  if(face===hasFace&&body===hasBody&&lastCondition===condition)return
  if(!face&&hasFace)faceFPS=''
  face=hasFace;body=hasBody
  fd.classList.toggle('ok',face)
  bd.classList.toggle('ok',body)
  if(condition!==lastCondition){
   clearTimeout(grace)
   lastCondition=condition
   missingSince=condition?performance.now():0
   if(condition)grace=setTimeout(()=>{
    update()
    grace=setTimeout(update,4000)
   },860)
  }
  update()
 }
 function notify(text,delay=2500){
  clearTimeout(timer)
  notice=text
  update()
  if(text&&Number.isFinite(delay))timer=setTimeout(()=>{notice='';update()},delay)
 }
 function camera(next){
  phase=next
  if(next)root.dataset.camera=next
  else delete root.dataset.camera
  const open=next==='setup'||next==='tracking'
  $('readout').hidden=$('trackingStatus').disabled=!open
  mode.querySelector('i').classList.toggle('active',open)
  if(next!=='tracking'){
   calibrated=false;body=face=false;lastCondition=source='';missingSince=faceAt=bodyAt=0
   clearTimeout(grace)
   fd.classList.remove('ok');bd.classList.remove('ok')
   faceFPS=''
   set(renderRate,'等待中')
  }
  notify('')
 }
 function reset(){
  calibrated=false
  if(notice==='已校准')notify('')
  else update()
 }
 signal.addEventListener('abort',()=>{clearTimeout(timer);clearTimeout(grace)},{once:true})
 return {camera,sample,notify,update,reset,
  faceSource(next){
   if(next===source)return
   const recovered=source==='slow'||source==='error'
   source=next
   faceFPS=''
   if(next){
    face=false
    fd.classList.remove('ok')
    clearTimeout(grace)
    lastCondition=''
    missingSince=0
   }
   if(next==='slow')notify('面捕延迟较高，可尝试切换模型',3500)
   else if(recovered)notify('')
   else update()
  },
  success(){
   calibrated=true
   notify('已校准',1400)
  },
  rates(render,capture){
   set(renderRate,render+' fps')
   faceFPS=capture+' fps'
   if(face&&!source)set(faceRate,faceFPS)
  }
 }
}
