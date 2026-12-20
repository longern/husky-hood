// GLR-Small v4 only, after SHA-256 verification. LiteRT WebGPU 2.6 folds
// BatchMatMul(adj_x=true) with constant RHS into a 1x1 convolution using
// the *untransposed* shape. Make the transpose explicit (no weight changes).
// TFLite schema v3: Model, SubGraph, Tensor, Operator, BatchMatMulOptions.
import {Builder,ByteBuffer} from 'flatbuffers'

export function prepareGLR(bytes){
 const fb=new ByteBuffer(bytes), root=fb.readUint32(0)
 if(!fb.__has_identifier('TFL3'))throw Error('Expected GLR TFLite')
 const field=(table,i)=>table+fb.__offset(table,4+2*i)
 function tables(t,i){
  const v=field(t,i),start=fb.__vector(v)
  return Array.from({length:fb.__vector_len(v)},(_,k)=>fb.__indirect(start+4*k))
 }
 function ints(t,i){
  const v=field(t,i),start=fb.__vector(v)
  return Array.from({length:fb.__vector_len(v)},(_,k)=>fb.readInt32(start+4*k))
 }
 const [graph]=tables(root,2), tensors=tables(graph,0), ops=tables(graph,3)
 if(tensors.length!==898||ops.length!==577)throw Error('Unsupported GLR graph')
 // Build a new header in front of the original tables. Builder offsets
 // count from the end. Share all existing tensors, weights and signatures.
 const b=new Builder(bytes.length+32768)
 b.createByteVector(bytes)
 const reuse=pos=>bytes.length-pos
 const ref=(t,i)=>reuse(fb.__indirect(field(t,i)))
 const offset=(i,value)=>b.addFieldOffset(i,value,0)
 function vector(values,refs=false){
  b.startVector(4,values.length,4)
  for(let i=values.length-1;i>=0;i--)refs?b.addOffset(values[i]):b.addInt32(values[i])
  return b.endVector()
 }
 const buffers=tables(root,4).map(reuse), nodes=tensors.map(reuse), steps=[]
 function tensor(shape,data){
  const dims=vector(shape)
  const values=data?b.createByteVector(new Uint8Array(new Int32Array(data).buffer)):0
  b.startObject(1)
  if(data)offset(0,values)
  const buffer=buffers.push(b.endObject())-1
  const name=b.createString('glr_transpose_'+nodes.length)
  b.startObject(9)
  offset(0,dims)
  b.addFieldInt8(1,data?2:0,0) // INT32 axes or FLOAT32 features
  b.addFieldInt32(2,buffer,0)
  offset(3,name)
  b.addFieldInt8(8,1,0)
  return nodes.push(b.endObject())-1
 }
 function operator(code,inputs,outputs,type,options){
  const ids=vector(inputs)
  b.startObject(5)
  b.addFieldInt32(0,code,0)
  offset(1,ids);offset(2,outputs)
  b.addFieldInt8(3,type,0)
  offset(4,options)
  steps.push(b.endObject())
 }
 let changes=0
 for(const op of ops){
  if(!fb.__offset(op,4)||fb.readUint32(field(op,0))!==9){steps.push(reuse(op));continue}
  const options=fb.__indirect(field(op,4))
  if(!fb.__offset(options,4)||!fb.readUint8(field(options,0))){steps.push(reuse(op));continue}
  const [x,y]=ints(op,1),shape=ints(tensors[x],0)
  const axes=shape.map((_,i)=>i)
  axes.splice(-2,2,shape.length-1,shape.length-2)
  const perm=tensor([axes.length],axes), result=tensor(axes.map(i=>shape[i]))
  // Reuse the existing Transpose opcode and its empty options table.
  operator(10,[x,perm],vector([result]),26,ref(ops[67],4))
  b.startObject(3)
  if(fb.__offset(options,6))b.addFieldInt8(1,fb.readUint8(field(options,1)),0)
  operator(9,[result,y],ref(op,2),101,b.endObject())
  changes++
 }
 if(changes!==4)throw Error('Unexpected GLR matrix operations')
 const t=vector(nodes,true),o=vector(steps,true),buf=vector(buffers,true)
 b.startObject(5)
 offset(0,t);offset(1,ref(graph,1));offset(2,ref(graph,2));offset(3,o);offset(4,ref(graph,4))
 const subgraphs=vector([b.endObject()],true)
 b.startObject(8)
 b.addFieldInt32(0,3,0)
 offset(1,ref(root,1));offset(2,subgraphs);offset(3,ref(root,3))
 offset(4,buf);offset(6,ref(root,6));offset(7,ref(root,7))
 const model=b.endObject()
 b.prep(16,0)
 b.finish(model,'TFL3')
 return b.asUint8Array()
}
