import {StorageBufferAttribute} from 'three/webgpu'
import {Fn, If, Loop, Return, instanceIndex, storage, uint, uniformArray, vec4} from 'three/tsl'
import {yieldPreview} from './preview-setup.mjs'

// Three r180 otherwise expands every suit target into two RGBA32F texels
// for every vertex. Keep only nonzero displacement pairs. Each vertex has
// its own range, so one GPU invocation can sum it in the original order.
export async function packSuit(geometry,signal) {
 const {position,normal}=geometry.attributes
 const morph=geometry.morphAttributes
 const count=position.count, offsets=new Uint32Array(count)
 let time=performance.now()
 async function scan(out) {
  for(let k=0;k<morph.position.length;k++){
   const dp=morph.position[k].array,dn=morph.normal[k].array
   for(let v=0,j=0;v<count;v++,j+=3){
    if(!(dp[j]||dp[j+1]||dp[j+2]||dn[j]||dn[j+1]||dn[j+2]))continue
    const offset=offsets[v]++
    if(!out)continue
    const i=8*offset
    out[i]=dp[j];out[i+1]=dp[j+1];out[i+2]=dp[j+2];out[i+3]=k
    out[i+4]=dn[j];out[i+5]=dn[j+1];out[i+6]=dn[j+2]
   }
   if(performance.now()-time>6){
    await yieldPreview(signal)
    time=performance.now()
   }
  }
 }
 await scan()
 const entries=offsets.reduce((sum,n)=>sum+n,count)
 const out=new Float32Array(entries*8)
 let start=count
 for(let i=0;i<count;i++){
  const end=start+offsets[i]
  const j=8*i
  out[j]=position.getX(i);out[j+1]=position.getY(i);out[j+2]=position.getZ(i);out[j+3]=start
  out[j+4]=normal.getX(i);out[j+5]=normal.getY(i);out[j+6]=normal.getZ(i);out[j+7]=end
  offsets[i]=start
  start=end
 }
 await scan(out)
 return out
}

export async function prepareSuit(renderer,rig,signal) {
 if(!renderer.backend.isWebGPUBackend||!rig.canCorrect)return
 const mesh=rig.garment
 if(!mesh)return
 const geometry=mesh.geometry,weights=mesh.morphTargetInfluences
 const {position,normal}=geometry.morphAttributes
 const count=geometry.attributes.position.count
 // Only specialize validated relative garment shapes. Other VRMs, small meshes
 // and WebGL continue to use the renderer's own morph path.
 if(!geometry.morphTargetsRelative||!position||position.length!==weights.length||
    normal?.length!==weights.length||geometry.morphAttributes.color||
    ![...position,...normal].every(a=>a.isBufferAttribute&&!a.normalized&&a.itemSize===3&&a.count===count))return
 const data=await packSuit(geometry,signal)
 signal.throwIfAborted()
 const rows=new StorageBufferAttribute(data,4)
 const source=storage(rows,'vec4',rows.count).toReadOnly()
 const values=uniformArray(weights,'float')
 const points=new StorageBufferAttribute(count,4),normals=new StorageBufferAttribute(count,4)
 const pos=storage(points,'vec4',count),norm=storage(normals,'vec4',count)
 const update=Fn(()=>{
  // Dispatch is rounded up to a whole workgroup. Some implementations
  // clamp out-of-range storage writes to the last element.
  If(instanceIndex.greaterThanEqual(uint(count)),()=>{Return()})
  const i=instanceIndex.mul(2)
  const base=source.element(i).toVar(),axis=source.element(i.add(1)).toVar()
  const p=base.xyz.toVar(),n=axis.xyz.toVar()
  Loop({start:uint(base.w),end:uint(axis.w),type:'uint'},({i})=>{
   const j=i.mul(2)
   const d=source.element(j).toVar()
   const w=values.element(uint(d.w)).toVar()
   p.addAssign(d.xyz.mul(w))
   n.addAssign(source.element(j.add(1)).xyz.mul(w))
  })
  pos.element(instanceIndex).assign(vec4(p,1))
  norm.element(instanceIndex).assign(vec4(n,0))
 })().compute(count)
 // Initialize storage before the first vertex binding. Use the same
 // buffers in the colour and shadow passes, before skeletal skinning.
 renderer.compute(update)
 // Palm calibration is lazy. Restore the CPU skin only for its synchronous
 // measurements, before returning to the WebGPU buffers.
 const bindPosition=geometry.attributes.position,morphs=geometry.morphAttributes
 rig.measureSkin=measure=>{
  geometry.setAttribute('position',bindPosition)
  geometry.morphAttributes=morphs
  try{return measure()}
  finally{
   geometry.setAttribute('position',points)
   geometry.morphAttributes={}
  }
 }
 geometry.setAttribute('position',points)
 geometry.setAttribute('normal',normals)
 geometry.morphAttributes={}
 geometry.addEventListener('dispose',()=>{
  update.dispose()
  renderer.backend.destroyAttribute(rows)
 })
 const last=weights.slice()
 rig.prepareDraw=()=>{
  if(weights.every((w,i)=>w===last[i]))return
  renderer.compute(update)
  for(let i=0;i<weights.length;i++)last[i]=weights[i]
 }
 return data
}
