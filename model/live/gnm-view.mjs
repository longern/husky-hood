// The fitted GNM surface and detail panels share the same capture frame.
const lip=[602,601,600,599,598,597,226,227,228,229,230,231,232,238,237,236,235,234,233,603,604,605,606,607]
const eyes=[[186,185,184,183,170,171,172,173,174,175,176,177,178,179,180,181,182],
 [557,556,555,554,541,542,543,544,545,546,547,548,549,550,551,552,553]]
function line(ctx,points,fill,edge,width=1){
 ctx.beginPath()
 for(const [x,y] of points)ctx.lineTo(x,y)
 if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
 if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
}
function dot(ctx,[x,y],color,r){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
}
function mesh(ctx,sample,surface,offset){
 const {points:p,yaw,pitch,roll}=sample
 const c=Math.cos(yaw+offset),s=Math.sin(yaw+offset),a=Math.cos(pitch),b=Math.sin(pitch)
 const u=Math.cos(roll),v=Math.sin(roll)
 const q=[]
 for(let i=0;i<p.length;i+=3){
  const x=u*p[i]-v*p[i+1],y=v*p[i]+u*p[i+1],z=p[i+2]
  q.push([80-.63*(c*x+s*(b*y+a*z)),66-.63*(a*y-b*z),c*(b*y+a*z)-s*x])
 }
 const faces=[]
 for(let i=0;i<surface.length;i+=3){
  const A=q[surface[i]],B=q[surface[i+1]],C=q[surface[i+2]]
  const x=B[0]-A[0],y=B[1]-A[1],z=(B[2]-A[2])*.63
  const h=C[0]-A[0],k=C[1]-A[1],m=(C[2]-A[2])*.63
  const nz=x*k-y*h
  if(nz<=0)continue
  const nx=y*m-z*k,ny=z*h-x*m
  const light=Math.round(45*Math.max(0,(-.38*nx-.56*ny+.73*nz)/Math.hypot(nx,ny,nz)))
  faces.push([A,B,C,A[2]+B[2]+C[2],light])
 }
 faces.sort((a,b)=>a[3]-b[3])
 for(const [a,b,c,,l] of faces)
  line(ctx,[a,b,c],'rgb('+(41+l)+','+(68+l)+','+(110+l)+')','#a4c9f581',.36)
 for(const [index,ids] of eyes.entries()){
  const eye=sample[index?'r':'l']
  const color=eye.quality>.15?'#96f0ee':'#7584a6'
  if(eye.open<=.04)line(ctx,[ids[0],...ids.slice(9).reverse()].map(i=>q[i]),null,color,1.4)
  else line(ctx,ids.map(i=>q[i]),'#122039',color,1.4)
 }
 line(ctx,lip.map(i=>q[i]),'#152238','#ffd1b8',1.25)
 if(sample.tongue.tracked&&sample.plane.distance>=-2){
  // Only the distal portion may be drawn in front of the lip contour.
  // The tongue root stays occluded even when the camera is rotated.
  const ids=[373,387,386,392,391,393,394]
  ctx.save()
  line(ctx,lip.map(i=>q[i]),null,null)
  ctx.clip()
  line(ctx,ids.map(i=>q[i]),null,'#ff8095',5)
  ctx.restore()
  const n=sample.plane.normal
  const visible=i=>n.reduce((s,v,j)=>s+v*(p[3*i+j]-p[678+j]),0)>=0
  line(ctx,ids.filter(visible).map(i=>q[i]),null,'#ff8095',5)
  dot(ctx,q[sample.plane.tip],'#fff',1.6)
 }
}
function profile(ctx,sample){
 const {points:p,plane,tongue}=sample
 const x=p[696]-p[1806],y=p[697]-p[1807],z=p[698]-p[1808]
 const h=Math.hypot(x,z),w=Math.hypot(x,y,z)
 const origin=[0,1,2].map(j=>(p[678+j]+p[699+j])*.5)
 const xy=i=>{
  const a=p[3*i]-origin[0],b=p[3*i+1]-origin[1],c=p[3*i+2]-origin[2]
  return [246+1.64*(x*c-z*a)/h,74-1.64*(h*b-y*(x*a+z*c)/h)/w]
 }
 const hi=xy(226),lo=xy(233)
 ctx.lineJoin=ctx.lineCap='round'
 const edge='#ffcea8'
 for(const ids of [[146,127,128,226,311],[118,137,233,320]])
  line(ctx,ids.map(xy),null,edge,3)
 for(const i of [226,233])dot(ctx,xy(i),edge,3)
 const dx=hi[0]-lo[0],dy=hi[1]-lo[1]
 const slope=plane.valid?dx/dy:0
 ctx.setLineDash([4,4])
 line(ctx,[[246-63*slope,11],[246+63*slope,137]],null,'#fff9d7',1.4)
 ctx.setLineDash([])
 if(tongue.tracked){
  for(const [a,b] of [[357,395],[701,729]])for(let i=a;i<b;i++)dot(ctx,xy(i),'#fb96aa85',1.6)
  line(ctx,[376,377,372,373,387,386,392,391,393,394].map(xy),null,'#ff879e',2)
  dot(ctx,xy(plane.tip),'#fff',3.5)
 }
}

// View both fitted eyelid loops in head space. The percentages are
// mirrored GLR closure targets, before the avatar's temporal filtering.
function eyelids(ctx,sample,target){
 const p=sample.points
 for(const [j,k] of ['l','r'].entries()){
  const eye=sample[k],ids=eyes[j],y=27+74*j
  const centre=(p[3*ids[0]]+p[3*ids[9]])/2
  // Keep the socket stationary throughout a blink. A wide-open eye
  // may need a little more headroom than the neutral drawing.
  const heights=ids.map(i=>p[3*i+1]-eye.cy+2)
  const hi=Math.max(...heights),lo=Math.min(...heights)
  const scale=Math.min(94/Math.max(23,Math.abs(p[3*ids[0]]-p[3*ids[9]])),48/Math.max(1,hi-lo))
  const offset=Math.max(hi*scale-25,Math.min(0,24+lo*scale))
  const xy=(x,h)=>[240-(x-centre)*scale,y+offset-(h-eye.cy+2)*scale]
  const loop=ids.map(i=>xy(p[3*i],p[3*i+1]))
  const lower=[loop[0],...loop.slice(9).reverse()]
  ctx.save()
  ctx.beginPath();ctx.rect(162,74*j,156,53);ctx.clip()
  if(eye.quality>.15){
   if(eye.open>.04){
    line(ctx,loop,'#293f5b',null)
    if(eye.centre&&eye.irisQuality>.25){
     ctx.save();ctx.clip()
     const iris=xy(...eye.centre)
     dot(ctx,iris,'#5789bc',5.45*scale)
     dot(ctx,iris,'#122039',2.35*scale)
     dot(ctx,iris,'#ecf9ff',1.5)
     ctx.restore()
    }
    line(ctx,lower,null,'#ffcb9c',1.7)
    line(ctx,loop.slice(0,10),null,'#82e9dd',2.1)
   }else line(ctx,lower,null,'#82e9dd',2.1)
  }else line(ctx,loop,null,'#728399',1)
  ctx.restore()
  ctx.fillStyle='#dbe9ff'
  const caption=eye.quality>.15?'闭合 '+Math.round(100*(target?.[k]??0))+'%':'未确认'
  ctx.fillText((j?'右眼  ':'左眼  ')+caption,240,65+74*j)
 }
 ctx.font='11px system-ui'
 ctx.fillStyle='#82e9dd';ctx.fillText('上眼睑',217,161)
 ctx.fillStyle='#ffcb9c';ctx.fillText('下眼睑',267,161)
}

export function createFitView($){
 const button=$('inspect3d'),canvas=$('gnmView')
 if(!button||!canvas)return
 const ctx=canvas.getContext('2d'),detail=$('inspectEyes')
 let surface,current,target,offset=0,drag,showEyes=false
 function chooseEyes(value){
  showEyes=value
  detail.setAttribute('aria-pressed',String(value))
  detail.textContent=value?'查看口腔':'查看眼部'
  canvas.setAttribute('aria-label',value?'拟合人脸与左右眼闭合度，青色为上眼睑，橙色为下眼睑':'拟合人脸与口腔侧面，虚线为唇面，距离为单目估算值')
 }
 detail.onclick=()=>{chooseEyes(!showEyes);draw()}
 function draw(){
  ctx.setTransform(2,0,0,2,0,0)
  ctx.fillStyle='#151d30';ctx.fillRect(0,0,320,172)
  ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle='#deebff'
  ctx.lineJoin=ctx.lineCap='round'
  if(!current?.points){ctx.fillText('等待有效人脸',160,90);return}
  ctx.save();ctx.beginPath();ctx.rect(0,0,158,150);ctx.clip()
  mesh(ctx,current,surface,offset)
  ctx.restore()
  line(ctx,[[159,12],[159,161]],null,'#394560')
  if(showEyes){
   ctx.fillStyle='#d1e1fa';ctx.fillText('3D 拟合 · 可拖动',80,161)
   eyelids(ctx,current,target)
   return
  }
  ctx.save();ctx.beginPath();ctx.rect(160,0,160,150);ctx.clip()
  profile(ctx,current)
  ctx.restore()
  let caption='3D 拟合 · 可拖动'
  const d=current.plane.distance,tracked=current.tongue.tracked
  ctx.fillStyle=tracked?'#ffccce':'#bbc7d8'
  const missing=current.tongue.weak?'深度不明 · 请稍侧脸':'舌尖未确认'
  const depth=Math.abs(d)<=2?'估计抵唇':(d<0?'唇内':'唇外')+'约 '+Math.round(Math.abs(d))+' mm'
  const travel=target?.tongueOut??current.tongue.out
  const estimate=travel>0?'辅助估计 · 伸舌 '+Math.round(travel*100)+'%':'伸舌待确认'
  ctx.fillText(!tracked?missing:current.tongue.assisted?estimate:depth,240,161)
  if(tracked&&current.tongue.out>0){
   const {side,height,curl}=current.tongue
   const axis=(v,positive,negative)=>Math.abs(v)<.32?'':v>0?positive:negative
   const moves=[axis(side,'偏左','偏右'),axis(height,'抬高','下垂'),axis(curl,'上卷','下卷')]
   caption=moves.filter(Boolean).join(' · ')||caption
  }
  ctx.fillStyle='#d1e1fa';ctx.fillText(caption,80,161)
 }
 function toggle(show){
  canvas.hidden=detail.hidden=!show;button.setAttribute('aria-pressed',String(show))
  button.textContent=show?'返回读数':'3D 解算'
  if(show)draw()
  else{current=target=null;offset=0;drag=null;ctx.clearRect(0,0,640,344)}
 }
 button.onclick=()=>toggle(canvas.hidden)
 canvas.onpointerdown=e=>{
  drag={x:e.clientX,offset};canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  offset=Math.max(-1.35,Math.min(1.35,drag.offset+(drag.x-e.clientX)*.018))
  draw()
 }
 canvas.onlostpointercapture=()=>{drag=null;offset=0;draw()}
 return {
  reset(enabled){chooseEyes(false);toggle(false);button.hidden=!enabled;surface=null},
  ready(triangles){surface=triangles},
  get active(){return !canvas.hidden&&!$('measures').hidden},
  update(sample,face){current=sample;target=face;if(this.active)draw()}
 }
}
