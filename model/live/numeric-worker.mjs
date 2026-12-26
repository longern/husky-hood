// Bounded postfix scalar graph -> one pure, straight-line WebAssembly
// function. The package supplies numbers and operation names, never bytes,
// imports, memory, calls, control flow, code URLs or shader source.
const instructions=new Map(Object.entries({
 abs:0x99,neg:0x9a,floor:0x9c,sqrt:0x9f,add:0xa0,sub:0xa1,
 mul:0xa2,div:0xa3,min:0xa4,max:0xa5
}))
const size=n=>n<128?[n]:[n%128+128,n>>7]
const section=(id,bytes)=>[id,...size(bytes.length),...bytes]
const floats=n=>[n,...Array(n).fill(0x7c)]
export function compileNumeric({inputs,outputs,ops}){
 if(!Number.isInteger(inputs)||inputs<1||inputs>32||!Number.isInteger(outputs)||outputs<1||outputs>16||
    !Array.isArray(ops)||!ops.length||ops.length>256)throw Error('Invalid driver limits')
 const body=[0]
 for(const op of ops){
  if(Number.isFinite(op)){
   const buffer=new DataView(new ArrayBuffer(8))
   buffer.setFloat64(0,op,true)
   body.push(0x44,...new Uint8Array(buffer.buffer))
  }else if(instructions.has(op))body.push(instructions.get(op))
  else if(typeof op==='string'&&/^in\d{1,2}$/.test(op)&&Number(op.slice(2))<inputs)
   body.push(0x20,Number(op.slice(2)))
  else throw Error('Unknown operation')
 }
 body.push(0x0b)
 const bytes=new Uint8Array([0,97,115,109,1,0,0,0,
  ...section(1,[1,0x60,...floats(inputs),...floats(outputs)]),
  ...section(3,[1,0]),...section(7,[1,1,102,0,0]),
  ...section(10,[1,...size(body.length),...body])])
 // The Wasm validator also checks stack depth, types and result count.
 return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports.f
}

if(typeof self!=='undefined'&&typeof document==='undefined'){
 let run
 self.onmessage=({data})=>{
  try{
   if(!run){
    run=compileNumeric(data)
    postMessage({ready:true})
   }else{
    const result=run(...data.values)
    postMessage({epoch:data.epoch,values:Array.isArray(result)?result:[result]})
   }
  }catch{postMessage({failed:true})}
 }
}
