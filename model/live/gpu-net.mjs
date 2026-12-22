import {compileGraph} from './gpu-graph.mjs'
import {kernels,cropShader} from './gpu-kernels.mjs'

function buffer(device,label,size,usage,values){
 const buf=device.createBuffer({label,size,usage,mappedAtCreation:!!values})
 if(values){
  new Uint8Array(buf.getMappedRange()).set(new Uint8Array(values.buffer,values.byteOffset,values.byteLength))
  buf.unmap()
 }
 return buf
}

// A worker owns one device, one camera texture and a fixed command list
// per network. Only final feature heads cross the GPU/JS boundary.
export async function createEngine(onError){
 const adapter=await navigator.gpu?.requestAdapter()
 if(!adapter)throw Error('WebGPU unavailable in worker')
 const device=await adapter.requestDevice()
 device.lost.then(info=>{if(info.reason!=='destroyed')onError('WebGPU device lost: '+info.message)})
 device.onuncapturederror=e=>onError(e.error.message)
 const module=device.createShaderModule({label:'Tracking layers',code:kernels})
 const layout=device.createBindGroupLayout({entries:['storage','read-only-storage','uniform'].map((type,binding)=>({
  binding,visibility:GPUShaderStage.COMPUTE,buffer:{type,hasDynamicOffset:binding===2}
 }))})
 const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]})
 const pipelines={}
 await Promise.all(['point','spatial','depth','imageOp','element','reduce','token','refine','crop'].map(async entryPoint=>{
  const crop=entryPoint==='crop'
  pipelines[entryPoint]=await device.createComputePipelineAsync({
   label:'Tracking / '+entryPoint,layout:crop?'auto':pipelineLayout,
   compute:{module:crop?device.createShaderModule({code:cropShader}):module,entryPoint}
  })
 }))
 const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'})
 const U=GPUBufferUsage
 let image
 function upload(frame){
  const {width,height}=frame
  if(!image||image.width!==width||image.height!==height){
   image?.destroy()
   image=device.createTexture({label:'Camera RGB',size:[width,height],format:'rgba8unorm',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
  }
  device.queue.copyExternalImageToTexture({source:frame},{texture:image},[width,height])
 }
 function network(name,view){
  const {commands,weights,input,heads,bytes}=compileGraph(view,name)
  const arena=buffer(device,name+' features',bytes,U.STORAGE|U.COPY_SRC|U.COPY_DST)
  const constants=buffer(device,name+' weights',weights.byteLength,U.STORAGE,weights)
  const stride=Math.max(256,device.limits.minUniformBufferOffsetAlignment)
  const args=new Uint32Array(stride*commands.length/4)
  commands.forEach((op,i)=>args.set(op.args,i*stride/4))
  const uniforms=buffer(device,name+' layers',args.byteLength,U.UNIFORM,args)
  const bind=device.createBindGroup({layout,entries:[
   {binding:0,resource:{buffer:arena}},{binding:1,resource:{buffer:constants}},
   {binding:2,resource:{buffer:uniforms,size:80}}
  ]})
  const cropData=buffer(device,'Crop',32,U.UNIFORM|U.COPY_DST)
  const readBytes=heads.flat().reduce((n,t)=>n+t.size*16,0)
  const read=buffer(device,name+' results',readBytes,U.COPY_DST|U.MAP_READ)
  let source,cropBind
  async function run(roi){
   const encoder=device.createCommandEncoder({label:name})
   const pass=encoder.beginComputePass({label:name})
   if(roi instanceof Float32Array){
    device.queue.writeBuffer(arena,input.addr*16,roi)
   }else{
    if(image!==source){
     source=image
     cropBind=device.createBindGroup({layout:pipelines.crop.getBindGroupLayout(0),entries:[
      {binding:0,resource:{buffer:arena}},{binding:1,resource:image.createView()},
      {binding:2,resource:sampler},{binding:3,resource:{buffer:cropData}}
     ]})
    }
    const {x,y,size,angle=0,signed=false,black=false}=roi
    const crop=new Float32Array([x,y,size*Math.cos(angle),size*Math.sin(angle),0,0,0,0])
    new Uint32Array(crop.buffer).set([input.width,+signed,input.addr,+black],4)
    device.queue.writeBuffer(cropData,0,crop)
    pass.setPipeline(pipelines.crop)
    pass.setBindGroup(0,cropBind)
    pass.dispatchWorkgroups(Math.ceil(input.width/8),Math.ceil(input.height/8))
   }
   let pipeline
   for(let i=0;i<commands.length;i++){
    const {kernel,workgroups}=commands[i]
    if(pipeline!==pipelines[kernel]){
     pipeline=pipelines[kernel]
     pass.setPipeline(pipeline)
    }
    pass.setBindGroup(0,bind,[i*stride])
    pass.dispatchWorkgroups(workgroups)
   }
   pass.end()
   let offset=0
   for(const tensor of heads.flat()){
    encoder.copyBufferToBuffer(arena,tensor.addr*16,read,offset,tensor.size*16)
    offset+=tensor.size*16
   }
   device.queue.submit([encoder.finish()])
   await read.mapAsync(GPUMapMode.READ)
   try{
    const raw=new Float32Array(read.getMappedRange())
    let cursor=0
    return heads.map(parts=>{
     const out=new Float32Array(parts.reduce((n,t)=>n+t.width*t.height*t.channels,0))
     let target=0
     for(const {width,height,lanes,channels} of parts){
      const step=4*lanes
      if(step===channels){
       const length=width*height*step
       out.set(raw.subarray(cursor,cursor+length),target)
       cursor+=length;target+=length
      }else{
       for(let i=0;i<width*height;i++){
        for(let j=0;j<channels;j++)out[target++]=raw[cursor+j]
        cursor+=step
       }
      }
     }
     return out
    })
   }finally{read.unmap()}
  }
  run.dispose=()=>{for(const buf of [arena,constants,uniforms,cropData,read])buf.destroy()}
  return run
 }
 return {network,upload,dispose:()=>device.destroy()}
}
