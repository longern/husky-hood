// Optional second worker. Never delay the face / pose loop on hand inference.
let nets
self.onmessage=async ({data:{init,frame,time}})=>{
 try{
  if(init){
   const {createTrackers}=await import(init.vision)
   nets=await createTrackers({hand:init.hand},error=>self.postMessage({error}))
   self.postMessage({ready:true})
   return
  }
  nets.upload(frame)
  const items=await nets.hand(frame,time)
  self.postMessage({items,aspect:frame.width/frame.height,time})
 }catch(error){self.postMessage({error:String(error)})}
 finally{frame?.close()}
}
