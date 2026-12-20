// GLR v4 dense_663_with_tongue. Measure symmetric cross-sections along
// the eye line so the same weights work at different crop sizes and rolls.
const blade=[379,380,381,382,383,384,385,388,389,390]
const root=[357,358,359,360,361,365,366,367,368,369]
const base=[...root,...root.map(i=>i+344)],tip=[381,393,721,391,384,724]
const eyeL=2*175,eyeR=2*546,cornerL=2*232,cornerR=2*602,upperLip=2*226
function medianSigma(variance,ids){
 const sigma=ids.map(i=>Math.sqrt(variance[i])).sort((a,b)=>a-b)
 const k=sigma.length/2
 return (sigma[k-1]+sigma[k])*.5
}

// Logistic regression against GMR v4 -> OpenXR tongue_out on the four
// Apache-2.0 GNM sample clips. A soft prior, never a visibility test or
// a metric depth observation. No other network runs on the device.
export function tonguePrior(xy,variance){
 const x=xy[eyeL]-xy[eyeR],y=xy[eyeL+1]-xy[eyeR+1]
 const scale=90/(x*x+y*y)
 const width=(a,b)=>((xy[2*a]-xy[2*b])*x+(xy[2*a+1]-xy[2*b+1])*y)*scale
 let front=0,back=0
 for(let j=0;j<blade.length;j++){
  front+=width(blade[j],719+j)
  back+=width(root[j],root[j]+344)
 }
 if(!(front>0&&back>0))return
 const sigma=medianSigma(variance,tip)
 // A hidden tip should not become positive evidence via the log ratio.
 if(sigma*90>13*Math.hypot(x,y))return
 const relative=sigma/medianSigma(variance,base)
 const z=9.935631*front/back+1.301195*Math.log(relative)+.184758*width(379,719)
  +.241235*width(380,720)+.309588*width(381,721)-21.351659
 if(Number.isFinite(z))return 1/(1+Math.exp(-z))
}

// Only consulted once GLR has independently established protrusion.
// A raised tongue can hide the upper incisors while two darker spaces
// remain on its sides. Sample three strips from the existing RGB crop.
// Require both brightness and chroma contrast against BOTH flanks so
// bright teeth, a uniform lip or a one-sided shadow alone cannot lift it.
export function upperContact(xy,rgb){
 if(!rgb||rgb.length!==448*448*3)return 0
 const dx=xy[eyeL]-xy[eyeR],dy=xy[eyeL+1]-xy[eyeR+1]
 const size=Math.hypot(xy[cornerL]-xy[cornerR],xy[cornerL+1]-xy[cornerR+1])
 const scale=size/Math.hypot(dx,dy)
 const u=dx*scale,v=dy*scale
 const contrast=(a,b)=>(a-b)/(a+b+1)
 const reds=[],chroma=[]
 for(const centre of [-8,0,8]){
  let red=0,warm=0
  const radius=centre===0?3:2
  for(let i=centre-radius;i<=centre+radius;i++)for(let j=1;j<=6;j++){
   const x=Math.round(xy[upperLip]+i*.037*u-j*.04*v)
   const y=Math.round(xy[upperLip+1]+i*.037*v+j*.04*u)
   if(x<0||y<0||x>=448||y>=448)return 0
   const k=3*(y*448+x)
   red+=rgb[k]
   warm+=Math.max(0,rgb[k]-rgb[k+1])
  }
  const n=(2*radius+1)*6
  reds.push(red/n);chroma.push(warm/n)
 }
 const separation=a=>contrast(a[1],Math.max(a[0],a[2]))
 const evidence=Math.min(separation(reds),separation(chroma),chroma[1]/(reds[1]+1))
 return Math.min(1,Math.max(0,(evidence-.1)/.15))
}
