// Resolve all references once. Inputs are normalized humanoid local rotations
// in radians. Outputs only address existing VRM expressions, never objects.
const list=(v,n)=>Array.isArray(v)&&v.length>0&&v.length<=n
function angle(vrm,bone,source){
 const {joint,axis}=source??{}
 if(typeof joint!=='string'||!Object.hasOwn(vrm.humanoid.normalizedHumanBones,joint)||
    !['x','y','z'].includes(axis))return
 const rotation=bone(joint)?.rotation
 if(rotation)return ()=>rotation[axis]
}

function curve(points){
 if(!list(points,32)||points.length<2||!points.every((p,i)=>list(p,2)&&p.length===2&&
    Number.isFinite(p[0])&&Math.abs(p[0])<=2*Math.PI&&(!i||p[0]>points[i-1][0])&&
    Number.isFinite(p[1])&&p[1]>=0&&p[1]<=1))return
 return x=>{
  if(x<=points[0][0])return points[0][1]
  for(let i=1;i<points.length;i++){
   const [b,end]=points[i]
   if(x>b)continue
   const [a,start]=points[i-1]
   return start+(end-start)*(x-a)/(b-a)
  }
  return points.at(-1)[1]
 }
}

function numeric(kernel,vrm,bone,canWrite){
 if(!list(kernel?.inputs,32)||!list(kernel.outputs,16)||!list(kernel.ops,256)||
    !kernel.outputs.every(canWrite)||new Set(kernel.outputs).size!==kernel.outputs.length||
    !kernel.ops.every(v=>Number.isFinite(v)||typeof v==='string'&&v.length<=8))return
 const read=kernel.inputs.map(source=>angle(vrm,bone,source))
 if(!read.every(Boolean)||typeof Worker==='undefined'||typeof WebAssembly==='undefined')return
 let worker,ready=false,busy=false,latest,epoch=0,timer
 function dispose(){
  clearTimeout(timer)
  worker?.terminate()
  worker=null
  ready=false
  latest=null
 }
 try{
  worker=new Worker(new URL('./numeric-worker.mjs',import.meta.url),{type:'module',name:'Avatar numeric driver'})
  worker.onerror=event=>{event.preventDefault();dispose()}
  worker.onmessageerror=dispose
  worker.onmessage=({data})=>{
   if(!worker)return
   clearTimeout(timer)
   if(data.ready){ready=true;return}
   if(!Array.isArray(data.values)||data.values.length!==kernel.outputs.length||!data.values.every(Number.isFinite)){
    dispose()
    return
   }
   busy=false
   if(epoch===data.epoch)latest=data.values
  }
  worker.postMessage({inputs:read.length,outputs:kernel.outputs.length,ops:kernel.ops})
  timer=setTimeout(dispose,5000)
 }catch{dispose();return}
 return {
  dispose,
  apply(enabled,write){
   if(!enabled){epoch++;latest=null;return}
   if(!ready)return
   if(latest)kernel.outputs.forEach((name,i)=>write(name,Math.max(0,Math.min(1,latest[i]))))
   // Single in flight, never queue stale poses or await a Worker in draw().
   if(!busy){
    busy=true
    worker.postMessage({epoch,values:read.map(get=>get())})
    timer=setTimeout(dispose,1000)
   }
  }
 }
}

export function bindDrivers(vrm,{curves,kernel,garment},bone){
 const manager=vrm.expressionManager
 if(!manager||(!kernel&&!curves))return
 const reserved=new Set(),drivers=[]
 const canWrite=name=>typeof name==='string'&&name.length<=96&&!reserved.has(name)&&
  !(garment&&name.startsWith(garment.prefix))&&manager.getExpression(name)?.expressionName===name
 const write=(name,value)=>manager.setValue(name,value)
 if(list(curves,96))for(const entry of curves){
  const read=angle(vrm,bone,entry),sample=curve(entry?.points)
  if(!read||!sample||!canWrite(entry.output))continue
  reserved.add(entry.output)
  drivers.push(()=>write(entry.output,sample(read())))
 }
 const asyncDriver=numeric(kernel,vrm,bone,canWrite)
 if(!drivers.length&&!asyncDriver)return
 return {
  apply(enabled){
   if(enabled)for(const run of drivers)run()
   asyncDriver?.apply(enabled,write)
  },
  dispose(){asyncDriver?.dispose()}
 }
}
