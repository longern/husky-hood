// Promise continuations alone don't allow pointer events or paints to run.
export async function yieldPreview(signal) {
 signal.throwIfAborted()
 if (globalThis.scheduler?.yield) await scheduler.yield()
 else await new Promise(resolve=>setTimeout(resolve,0))
 signal.throwIfAborted()
}

// compileAsync builds the node graphs synchronously before awaiting GPU
// pipelines. Compile with the same camera, lights and environment as the
// preview, in small batches so UI events can run between materials.
export async function warmPreview(renderer,scene,camera,signal) {
 if(!renderer.backend.isWebGPUBackend)return
 const meshes=[]
 scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 const mask=meshes.map(o=>o.layers.mask)
 try {
  for(const o of meshes)o.layers.disableAll()
  for(let j=0;j<meshes.length;j+=3){
   const end=Math.min(j+3,meshes.length)
   for(let i=j;i<end;i++)meshes[i].layers.mask=mask[i]
   await renderer.compileAsync(scene,camera)
   await yieldPreview(signal)
   for(let i=j;i<end;i++)meshes[i].layers.disableAll()
  }
 } finally {
  meshes.forEach((o,i)=>{o.layers.mask=mask[i]})
 }
}
