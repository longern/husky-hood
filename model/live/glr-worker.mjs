// Loaded only when GLR-Small is selected. LiteRT.js needs a classic
// worker for its importScripts loader. WASM hosts the WebGPU delegate.
import {loadLiteRt,loadAndCompile,Tensor,getWebGpuDevice} from '@litertjs/core'
import {prepareGLR} from './glr-graph.mjs'
import {assetReader} from './remote-assets.mjs'
import {surface} from './glr-pose.mjs'
import {createGlrTracker} from './glr-track.mjs'

let track

const cdn='https://cdn.jsdelivr.net/npm/@litertjs/core@2.6.0/wasm/litert_wasm_internal.'
const weights='https://huggingface.co/google/glr-v4/resolve/e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a/v4_0/tflite/glr_head_small/model.tflite'
const files={
 graph:[weights,33359088,'3bc19356b095dd4973e9781c771eb0838787f7dc5c3e1544b56c7670d01cb174'],
 glue:[cdn+'js',278825,'43bc8c66b43e04630337c90edcea16b133a9f543d008e496a1550d3a229bc9ac'],
 wasm:[cdn+'wasm',11131135,'13db768de5c7a087517e46a0172c81102a7983bd159e6e47b0a0b933bae60014']
}
const status=status=>self.postMessage({status})
const fail=error=>self.postMessage({error:String(error).slice(0,400)})
const rgb=new Uint8Array(448*448*3)
let model,ctx
async function start(requestHalf){
 if(!navigator.gpu)throw Error('WebGPU unavailable')
 const read=await assetReader('husky-glr-v1',files,status)
 const [glue,wasm,bytes]=await Promise.all([read('glue'),read('wasm'),read('graph')])
 const script=URL.createObjectURL(new Blob([glue],{type:'text/javascript'}))
 const binary=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
 try{
  self.Module={locateFile:()=>binary}
  // The fragment tells LiteRT this is a complete script URL, not a folder.
  await loadLiteRt(script+'#litert.js')
 }finally{
  URL.revokeObjectURL(script)
  URL.revokeObjectURL(binary)
 }
 const device=getWebGpuDevice()
 if(!device)throw Error('WebGPU device unavailable')
 device.lost.then(info=>fail(info.message||'WebGPU device lost'))
 device.addEventListener('uncapturederror',e=>fail(e.error))
 const supportsHalf=device.features.has('shader-f16')
 const precision=requestHalf&&supportsHalf?'fp16':'fp32'
 status('正在编译 GLR-Small · '+precision.toUpperCase())
 model=await loadAndCompile(prepareGLR(bytes),{accelerator:'webgpu',gpuOptions:{precision}})
 const outputs=model.getOutputDetails()
 if(outputs.length!==2||outputs[0].name!=='landmarks_pixel'||outputs[1].name!=='landmarks_variances')
  throw Error('Unexpected GLR outputs')
 ctx=new OffscreenCanvas(448,448).getContext('2d',{willReadFrequently:true,alpha:false})
 self.postMessage({ready:true,surface,supportsHalf,precision})
}

async function estimate(tracker,crop,roi,inspect,time){
 ctx.drawImage(crop,0,0,448,448)
 const rgba=ctx.getImageData(0,0,448,448).data
 for(let i=0,j=0;i<rgba.length;i+=4){
  rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2]
 }
 const input=new Tensor(rgb,[1,448,448,3])
 let outputs
 try{
  outputs=await model.run(input)
  if(!outputs.every(t=>t.accelerator==='webgpu'))throw Error('GLR requires WebGPU')
  const [xy,variances]=await Promise.all(outputs.map(t=>t.data()))
  return tracker.measure(xy,variances,roi,inspect,time,rgb)
 }finally{
  input.delete()
  for(const tensor of outputs||[])tensor.delete()
 }
}

self.onmessage=async({data})=>{
 try{
  if(data.init){
   track=createGlrTracker(data.gnm)
   await start(data.half)
  }else if(data.solver)track=createGlrTracker(data.solver==='gnm')
  else if(data.calibrate)track.calibrate(data.calibrate,data.reference)
  else if(data.clear)track.clear()
  else self.postMessage({sample:await estimate(track,data.crop,data.roi,data.inspect,data.time),time:data.time,epoch:data.epoch})
 }catch(e){fail(e)}
 finally{data.crop?.close()}
}
