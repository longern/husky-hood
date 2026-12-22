// Count completions, not requestAnimationFrame callbacks. In particular,
// animation can advance while the previous WebGPU frame is still pending.
export function liveBudget(){
 let start,completed,faces,slow,fast,level,nextPose,nextFace
 function reset(now){
  start=nextPose=nextFace=now
  completed=faces=slow=fast=level=0
 }
 reset(0)
 return {
  reset,
  rendered(){completed++},
  tracked(){faces++},
  // Reserve time for the renderer on a saturated adapter. Keep pose tracking
  // running independently when GLR is still reading the previous frame.
  request(now,available){
   const faceDue=available&&now>=nextFace-2,poseDue=now>=nextPose-2
   // Carry fractional frame times forward. Reset a missed deadline after
   // a long inference rather than queueing a burst of catch-up frames.
   const advance=(at,rate)=>{
    const step=1000/rate
    return at+step>now+2?at+step:now+step
   }
   if(faceDue)nextFace=advance(nextFace,[30,24,20,15][level])
   if(poseDue)nextPose=advance(nextPose,level>=2?12:14)
   return {faceDue,poseDue}
  },
  get level(){return level},
  sample(now){
   const ms=now-start
   if(ms<1000)return
   const render=completed*1000/ms,face=faces*1000/ms
   completed=faces=0
   start=now
   // Skip suspended tabs and allow a warm-up window for shader compilation.
   if(ms>5000){fast=slow=0;return}
   slow=render<27?slow+1:0
   fast=render>36?fast+1:0
   if(slow>=2&&level<3){
    level=render<16?3:level+1
    slow=fast=0
   }else if(fast>=4&&level>0){
    level--
    slow=fast=0
   }
   return {render,face}
  },
  ratio(width,height,dpr){
   const full=Math.min(1.5,dpr,Math.sqrt(2100000/(width*height)))
   if(!level)return full
   const ceiling=[0,1100000,650000,340000][level]
   return Math.min(full,Math.max(.52,Math.min(full*[1,.84,.66,.5][level],Math.sqrt(ceiling/(width*height)))))
  }
 }
}
