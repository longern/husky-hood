// Promise continuations alone don't allow pointer events or paints to run.
export async function yieldPreview(signal) {
 signal.throwIfAborted()
 if (globalThis.scheduler?.yield) await scheduler.yield()
 else await new Promise(resolve=>setTimeout(resolve,0))
 signal.throwIfAborted()
}

// The studio's reflection probe is real work on this same device. Time
// its completion while the avatar loads, without adding a benchmark pass.
export function measureStudioQueue(queue) {
 const submitted=performance.now()
 return queue.onSubmittedWorkDone().then(()=>performance.now()-submitted,()=>0)
}

// Fast workers can compile in one pass. On a busy device the driver may
// defer substantial pipeline work until its first draw. Prime one mesh at
// a time on the still-hidden canvas and leave a frame for UI composition.
// The regular draw sets its own full drawing buffer size before reveal.
export async function warmPreview(renderer,scene,camera,signal,{remote=false,queueMs=0}={}) {
 if(!renderer.backend.isWebGPUBackend)return
 signal.throwIfAborted()
 if(remote&&queueMs<50)return renderer.compileAsync(scene,camera)
 const meshes=[]
 scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 const mask=meshes.map(o=>o.layers.mask)
 const batch=remote?1:3
 if(remote)renderer.setDrawingBufferSize(48,48,1)
 let drawn=Promise.resolve()
 try{
  for(const o of meshes)o.layers.disableAll()
  for(let j=0;j<meshes.length;j+=batch){
   const end=Math.min(j+batch,meshes.length)
   for(let i=j;i<end;i++)meshes[i].layers.mask=mask[i]
   // Build the next graph while the previous draw completes. Never put
   // another draw behind that one on the GPU queue.
   await Promise.all([drawn,renderer.compileAsync(scene,camera)])
   signal.throwIfAborted()
   if(remote&&globalThis.requestAnimationFrame){
    await new Promise(resolve=>requestAnimationFrame(resolve))
    signal.throwIfAborted()
   }else await yieldPreview(signal)
   if(remote){
    renderer.render(scene,camera)
    drawn=renderer.backend.device.queue.onSubmittedWorkDone()
   }
   for(let i=j;i<end;i++)meshes[i].layers.disableAll()
  }
  await drawn
 }finally{
  meshes.forEach((o,i)=>{o.layers.mask=mask[i]})
 }
}
