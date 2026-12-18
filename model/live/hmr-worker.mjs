// Optional single-person path. No camera permission, microphone, telemetry,
// frame upload or CPU inference provider in this worker.
import {expand} from './hmr-expand.mjs'
import {personBox,fitInputs,decodeHMR} from './hmr-pose.mjs'

const cdn='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/'
const weights='https://huggingface.co/momolesang/InstantHMR/resolve/fcde80ffe1181c946ef99251484c80083e8faede/'
const files={
 api:[cdn+'ort.webgpu.min.mjs',70742,'329cd956772397a1aedd668e911195d39afefb182f6fc14aafa4f08ac8d8f379'],
 glue:[cdn+'ort-wasm-simd-threaded.asyncify.mjs',53457,'59cf781530e1a16df2a291d78798e3ec1152467edaec402d6f9599d85047c302'],
 wasm:[cdn+'ort-wasm-simd-threaded.asyncify.wasm',28747738,'ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec'],
 net:[weights+'instanthmr-medium-commercial-fit1.onnx',83175072,'48d26dce52da3fb167922e36734c16b64d08d439230801414ee484be41d4fe35'],
 body:[weights+'mhr-body.onnx',12676712,'eca2224d724f91b9e4f4bd7c86f6eafc74ab59ff0494bfb462e375cd04dac0fb']
}
const status=message=>self.postMessage({status:message})
let cache,done=0
const total=Object.values(files).reduce((s,f)=>s+f[1],0)
async function readFile(key){
 const [url,size,digest]=files[key]
 const cached=await cache?.match(url).catch(()=>undefined)
 const response=cached||await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(180000)})
 if(!response.ok)throw Error('HTTP '+response.status+' '+key)
 const reader=response.body.getReader()
 const data=new Uint8Array(size)
 let offset=0,percent=-1
 for(;;){
  const chunk=await reader.read()
  if(chunk.done)break
  data.set(chunk.value,offset)
  offset+=chunk.value.length
  const value=Math.floor((done+offset)*100/total)
  if(value!==percent){
   percent=value
   status('正在'+(cached?'读取缓存':'下载资源')+' · '+value+'%')
  }
 }
 const sha=await crypto.subtle.digest('SHA-256',data)
 if(offset!==size||Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')!==digest){
  if(cached){await cache.delete(url);return readFile(key)}
  throw Error('Invalid digest '+key)
 }
 done+=size
 if(!cached&&cache)await cache.put(url,new Response(data)).catch(()=>{})
 return data
}

let ort,net,body,precision,ctx,history={},lastBox,lastTime=-Infinity
const options={executionProviders:['webgpu'],freeDimensionOverrides:{batch:1},
 graphOptimizationLevel:'all',extra:{session:{disable_cpu_ep_fallback:'1'}}}
async function start(){
 const adapter=await navigator.gpu?.requestAdapter()
 if(!adapter)throw Error('WebGPU unavailable')
 try{cache=await caches.open('husky-hmr-v1')}catch{/* private mode */}
 // Pin and hash the runtime too. WASM hosts ORT and submits GPU work.
 const url=data=>URL.createObjectURL(new Blob([data],{type:'text/javascript'}))
 const api=url(await readFile('api')),glue=url(await readFile('glue'))
 try{
  ort=await import(api)
  ort.env.wasm.numThreads=1
  ort.env.wasm.wasmPaths={mjs:glue}
  ort.env.wasm.wasmBinary=await readFile('wasm')
  const decoder=await readFile('body')
  status('正在初始化 WebGPU 解码器')
  body=await ort.InferenceSession.create(decoder,options)
 }finally{URL.revokeObjectURL(api);URL.revokeObjectURL(glue)}
 ort.env.wasm.wasmBinary=undefined
 let graph=await readFile('net')
 if(adapter.features.has('shader-f16')){
  status('正在编译 FP16 模型')
  try{
   net=await ort.InferenceSession.create(graph,options)
   precision='FP16'
  }catch(e){console.warn('FP16 session failed, retrying FP32 on WebGPU',e)}
 }
 if(!net){
  status('正在展开权重并编译 FP32 模型')
  graph=new Uint8Array(expand(graph.buffer).buffer)
  net=await ort.InferenceSession.create(graph,options)
  precision='FP32'
 }
 ctx=new OffscreenCanvas(288,288).getContext('2d',{willReadFrequently:true,alpha:false})
 self.postMessage({ready:precision})
}

async function estimate({frame,points,time,lens}){
 const {width,height}=frame
 if(time-lastTime>750||history.width!==width||history.height!==height){
  history={width,height}
  lastBox=null
 }
 lastTime=time
 const box=personBox(points,width,height,lastBox)
 if(!box)return null
 lastBox=box
 const input=fitInputs(box,width,height,lens)
 ctx.fillStyle='#000'
 ctx.fillRect(0,0,288,288)
 ctx.drawImage(frame,...input.crop_box,0,0,288,288)
 frame.close()
 const rgba=ctx.getImageData(0,0,288,288).data
 const rgb=new Uint8Array(288*288*3)
 for(let i=0,j=0;i<rgba.length;i+=4){
  rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2]
 }
 const feeds={image:new ort.Tensor('uint8',rgb,[1,288,288,3])}
 for(const [key,data] of Object.entries(input)){
  feeds[key]=new ort.Tensor('float32',Float32Array.from(data),[1,data.length])
 }
 const {mhr_params,shape_params,cam_trans,joints_2d}=await net.run(feeds)
 const {joints_3d}=await body.run({mhr_params,shape_params},['joints_3d'])
 return decodeHMR({xy:joints_2d.data,xyz:joints_3d.data,translation:cam_trans.data},points,width,height,history,time)
}

self.onmessage=async({data})=>{
 try{
  if(data.init)await start()
  else self.postMessage({b:await estimate(data),time:data.time})
 }catch(e){
  self.postMessage({error:String(e).slice(0,400)})
 }finally{data.frame?.close()}
}
