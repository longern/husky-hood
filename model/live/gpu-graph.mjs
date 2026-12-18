// Reader for the seven fixed, SHA-verified MediaPipe float16 v1 graphs
// shipped by pack.py. Not a general-purpose TFLite or archive loader.
const groups=n=>Math.ceil(n/4)
const product=a=>a.reduce((x,y)=>x*y,1)
const half=new Float32Array(65536)
for(let i=0;i<half.length;i++){
 const exponent=(i>>10)&31
 half[i]=(i&32768?-1:1)*(exponent?1+(i&1023)/1024:(i&1023)/1024)*2**(Math.max(1,exponent)-15)
}

function flatbuffer(view){
 const int=p=>view.getInt32(p,true)
 const field=(p,i)=>{
  const v=p-int(p),pos=4+2*i
  return pos<view.getUint16(v,true)?view.getUint16(v+pos,true):0
 }
 const val=(p,i,byte=false)=>{
  const j=field(p,i)
  return j ? (byte?view.getInt8(p+j):int(p+j)) : 0
 }
 const ref=p=>p+int(p)
 const child=(p,i)=>field(p,i)?ref(p+field(p,i)):0
 function vector(p,i,table=false){
  const v=child(p,i)
  if(!v)return []
  return Array.from({length:int(v)},(_,k)=>(table?ref:int)(v+4+k*4))
 }
 const model=int(0)
 const graph=vector(model,2,true)[0]
 const codes=vector(model,1,true).map(c=>val(c,3)||val(c,0,true))
 const buffers=vector(model,4,true).map(b=>child(b,0))
 function constants(tensor,offset,shape){
  const n=int(offset)/2
  const raw=new Float32Array(n)
  for(let i=0;i<n;i++)raw[i]=half[view.getUint16(offset+4+i*2,true)]
  const sparse=child(tensor,6)
  if(!sparse)return raw
  // Pose detector 1x1 weights use CSR on the innermost dimension.
  const dim=vector(sparse,2,true).at(-1)
  const indices=i=>{
   const v=child(child(dim,i+1),0)
   const Type=[null,Int32Array,Uint16Array,Uint8Array][val(dim,i,true)]
   return new Type(view.buffer,view.byteOffset+v+4,int(v))
  }
  const rows=indices(2),columns=indices(4),dense=new Float32Array(product(shape))
  for(let row=0;row<rows.length-1;row++){
   for(let i=rows[row];i<rows[row+1];i++)dense[row*shape.at(-1)+columns[i]]=raw[i]
  }
  return dense
 }
 const tensors=vector(graph,0,true).map(t=>{
  const shape=vector(t,0),data=buffers[val(t,2)],type=val(t,1,true)
  const channels=shape.at(-1)||1
  const width=shape.length>2?shape.at(-2):1,height=shape.length>3?shape[1]:1
  const lanes=groups(channels)
  const obj={shape,width,height,channels,lanes,size:width*height*lanes}
  if(data&&type===1)obj.values=constants(t,data,shape)
  if(data&&type===2)obj.ints=Array.from({length:int(data)/4},(_,i)=>int(data+4+i*4))
  return obj
 })
 const ops=[]
 for(const o of vector(graph,3,true)){
  const code=codes[val(o,0)],ins=vector(o,1).map(i=>tensors[i]),dst=vector(o,2)[0]
  const options=child(o,4)
  const opt=n=>options?val(options,n,true):0
  if(code===6||code===124||code===22){
   // Constants are densified and widened once during upload. Reshapes in
   // these models only reinterpret the final output or prepend a unit axis.
   tensors[dst]=ins[0]
  }else if(code===2&&opt(0)===1){
   tensors[dst].parts=ins // final detector heads, joined during readback
  }else{
   ops.push({code,ins,out:tensors[dst],opt})
  }
 }
 return {input:tensors[vector(graph,1)[0]],outputs:vector(graph,2).map(i=>tensors[i]),ops}
}

export function unpackTask(buffer){
 const v=new DataView(buffer),text=new TextDecoder(),files={}
 // Task bundles use stored ZIP entries. Use central offsets, including
 // padding before individual FlatBuffers.
 let p=v.getUint32(buffer.byteLength-6,true)
 const count=v.getUint16(buffer.byteLength-12,true)
 for(let i=0;i<count;i++){
  if(v.getUint32(p,true)!==0x02014b50 || v.getUint16(p+10,true)!==0)throw Error('Invalid task bundle')
  const len=v.getUint16(p+28,true),name=text.decode(new Uint8Array(buffer,p+46,len))
  const local=v.getUint32(p+42,true)
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true)
  if(name.endsWith('.tflite'))files[name.slice(0,-7)]=new DataView(buffer,start,v.getUint32(p+24,true))
  p+=46+len+v.getUint16(p+30,true)+v.getUint16(p+32,true)
 }
 return files
}

export function compileGraph(view,name){
 const pose=name==='pose_landmarks_detector'
 const indices=pose?[0,1,3,4]:name==='face_landmarks_detector'?[0,1]:null
 const {input,outputs,ops}=flatbuffer(view)
 const heads=(indices||outputs.map((_,i)=>i)).map(i=>outputs[i].parts||[outputs[i]])
 const kept=new Set(heads.flat())
 // Trim unused branches (notably the body segmentation decoder).
 const used=new Set(kept)
 const steps=ops.reverse().filter(({out,ins})=>{
  if(!used.has(out))return false
  for(const tensor of ins)used.add(tensor)
  return true
 }).reverse()
 steps.forEach(({ins},i)=>{for(const tensor of ins)tensor.last=i})
 let high=0
 const live=new Set()
 function allocate(t){
  let addr=0
  for(const other of Array.from(live).sort((a,b)=>a.addr-b.addr)){
   if(other.addr>=addr+t.size)break
   addr=other.addr+other.size
  }
  t.addr=addr
  high=Math.max(addr+t.size,high)
  live.add(t)
 }
 allocate(input)
 const blocks=[]
 let total=0
 function upload(t,data=t.values){
  if(t.weight!=null)return t.weight
  if(!data)throw Error('Missing model constant')
  t.weight=total
  blocks.push({offset:total*4,data})
  total+=groups(data.length)
  return t.weight
 }
 const commands=[]
 for(const [index,{code,ins,out:y,opt}] of steps.entries()){
  allocate(y)
  let [a,b,bias]=ins
  let kernel,weight=0,k=1,stride=1,pad=0,activation=0,flags=0,bc=0,offset=0
  let count=y.size
  switch(code){
   case 3:case 4:case 9:{
    const depth=code===4
    if(code!==9){
     k=b.shape[1]
     stride=opt(1)
     activation=opt(depth?4:3)
     if(!opt(0))pad=Math.max(0,Math.floor(((y.width-1)*stride+k-a.width)/2))
    }
    offset=upload(bias)
    if(depth){
     kernel='depth'
     const values=new Float32Array(k*k*y.lanes*4)
     for(let j=0;j<k*k;j++)values.set(b.values.subarray(j*y.channels,(j+1)*y.channels),j*y.lanes*4)
     weight=upload(b,values)
    }else{
     kernel=k===1?'point':'spatial'
     if(k===1)count=groups(y.width*y.height)*y.lanes
     // Output-channel major filters -> [tap, input4, output4, lane, vec4].
     const values=new Float32Array(k*k*a.lanes*y.lanes*16)
     let i=0
     for(let o=0;o<y.channels;o++){
      for(let j=0;j<k*k;j++){
       const start=(j*a.lanes*y.lanes+(o>>2))*16+(o&3)
       for(let c=0;c<a.channels;c++)values[start+(c>>2)*16*y.lanes+(c&3)*4]=b.values[i++]
      }
     }
     if(i!==b.values.length)throw Error('Unexpected convolution shape')
     weight=upload(b,values)
    }
    break
   }
   case 17:stride=2;kernel='imageOp';break
   case 34:pad=b.ints[2];kernel='imageOp';break
   case 23:case 5:case 39:kernel='imageOp';break
   case 40:case 74:{
    kernel='reduce'
    flags=b.ints.includes(-1)||b.ints.includes(3)?0:1
    break
   }
   case 2:
    kernel='token';weight=upload(a);a=b;break
   case 45:
    // Blendshape token slices are contiguous prefixes of the tensor.
    kernel='element';break
   case 0:case 14:case 18:case 19:case 41:case 42:case 54:case 59:case 75:case 76:case 99:
    kernel='element'
    if(b){
     bc=b.channels
     flags=(b.width*b.height===1?1:0)+(b.values?2:0)
     weight=b.values?upload(b):b.addr
    }
    if(code===0)activation=opt(0)
    break
   default:throw Error('Unsupported model operator '+code)
  }
  const args=[a.addr,weight,y.addr,y.size,a.width,a.height,a.lanes,a.channels,
   y.width,y.height,y.lanes,y.channels,k,stride,pad,activation,offset,code,flags,bc]
  if(!args.every(Number.isInteger))throw Error('Invalid bindings for operator '+code)
  commands.push({kernel,args,workgroups:Math.ceil(count/64)})
  for(const t of ins)if(t.last===index&&!kept.has(t))live.delete(t)
 }
 // Fuse the 7x7 heatmap refinement into the pose graph. Only send
 // landmarks across the device boundary, not the 64x64x39 heatmap.
 if(pose){
  const [[points],,[heat]]=heads
  if(points.channels!==195||heat.channels!==39||heat.width!==64||heat.height!==64)
   throw Error('Unexpected pose output shape')
  const refined={width:39,height:1,channels:5,lanes:2,size:78}
  allocate(refined)
  commands.push({kernel:'refine',args:[points.addr,heat.addr,refined.addr,39],workgroups:1})
  heads[0]=[refined]
  heads.splice(2,1)
 }
 const weights=new Float32Array(total*4)
 for(const {data,offset} of blocks)weights.set(data,offset)
 return {input,heads,commands,weights,bytes:high*16}
}
