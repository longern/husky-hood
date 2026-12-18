// Only for the SHA-verified medium-commercial fit 1 graph. Avoid a second
// network download on devices without shader-f16. Walk the ONNX protobuf
// once to recalculate nested lengths and once to emit the expanded model.
// Preserve existing FP32, integer and boolean tensors and all other fields.
export function expand(buffer) {
 const a=new Uint8Array(buffer), dv=new DataView(buffer)
 const half=new Float32Array(65536)
 for(let i=0;i<65536;i++){
  const e=i>>10&31, m=i&1023
  half[i]=(i&32768?-1:1)*(e===31?(m?NaN:Infinity):e?(1+m/1024)*2**(e-15):m*2**-24)
 }
 const nodes={model:{7:'graph'},graph:{1:'node',5:'tensor',11:'value',12:'value',13:'value'},
  node:{5:'attr'},attr:{5:'tensor',6:'graph',10:'tensor',11:'graph'},tensor:{},
  value:{2:'type'},type:{1:'tensorType'},tensorType:{}}
 const stats={fp16:0,attrs:0,types:0,weights:0}
 const texts=new TextDecoder()
 const bytes=n=>n<128?1:n<16384?2:n<2097152?3:n<268435456?4:5
 let out,v
 function parse(kind,i,end){
  const entries=[]
  function read(){
   let n=0
   for(let j=0;j<10&&i<end;j++){
    const b=a[i++];n+=(b&127)*2**(7*j);if(b<128)return n
   }
   throw new Error('bad varint')
  }
  let name,fp16=false
  while(i<end){
   const start=i,tag=read(),id=tag>>3,w=tag&7
   const field={start,tag,id}
   if(w===2){
    const n=read()
    field.offset=i;i+=n
    if(kind==='attr'&&id===1)name=texts.decode(a.subarray(field.offset,i))
   }else if(w===0){
    field.num=read()
    if(kind==='tensor'&&id===2&&field.num===10)fp16=true
   }else if(w===1||w===5)i+=w===1?8:4
   else throw new Error('wire')
   if(i>end)throw new Error('range')
   field.end=i
   entries.push(field)
  }
  let size=0,raw=false
  for(const f of entries){
   const {tag,id,start,offset,end}=f
   let len
   if(nodes[kind][id]){
    f.child=parse(nodes[kind][id],offset,end)
    len=f.child.size
   }else if(fp16&&id===9){
    raw=true
    f.convert=true
    if((end-offset)%2)throw new Error('length')
    stats.fp16++;stats.weights+=end-offset
    len=2*(end-offset)
   }else if(f.num===10&&(fp16&&id===2||kind==='tensorType'&&id===1||kind==='attr'&&id===3&&['to','dtype','output_dtype'].includes(name))){
    f.replace=true
    if(kind==='attr')stats.attrs++
    if(kind==='tensorType')stats.types++
   }
   f.len=len
   size+=len!==undefined?bytes(tag)+bytes(len)+len:f.replace?bytes(tag)+1:end-start
  }
  if(fp16&&!raw)throw new Error('fp16 tensor without raw_data')
  return {size,entries}
 }
 const tree=parse('model',0,a.length)
 out=new Uint8Array(tree.size)
 v=new DataView(out.buffer)
 let pos=0
 function write(n){while(n>=128){out[pos++]=128|(n&127);n>>>=7}out[pos++]=n}
 function emit(tree){
  for(const f of tree.entries){
   if(f.replace){write(f.tag);write(1)}
   else if(f.len===undefined){out.set(a.subarray(f.start,f.end),pos);pos+=f.end-f.start}
   else{
    write(f.tag);write(f.len)
    if(f.convert){
     for(let j=f.offset;j<f.end;j+=2){v.setFloat32(pos,half[dv.getUint16(j,true)],true);pos+=4}
    }else emit(f.child)
   }
  }
 }
 emit(tree)
 if(pos!==out.length)throw new Error('mismatch')
 return {buffer:out.buffer,stats}
}
