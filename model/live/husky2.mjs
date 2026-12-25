// Build the standalone MToon variant of the published S18 VRM.
// Run node model/live/husky2.mjs after exporting a new S18.
import {writeFile} from 'node:fs/promises'
import {packS18,sourceS18} from './s18-source.mjs'
import {PNG} from 'pngjs'
import pattern from '../husky-pattern.json' with {type:'json'}

const asset=file=>new URL('../../live/'+file,import.meta.url)
const source=packS18(await sourceS18())
const headerSize=source.readUInt32LE(12)
const doc=JSON.parse(source.toString('utf8',20,20+headerSize))
const bin=source.subarray(28+headerSize)
const meta=doc.extensions.VRMC_vrm.meta
if(meta.name!=='S18 Husky • Live'||doc.buffers.length!==1)throw Error('Expected the published S18 VRM')
meta.name='哈士奇2'
doc.extensionsUsed.push('VRMC_materials_mtoon')

const images=new Map(doc.images.map(image=>[image.name,image]))
const changes=new Map()
function read(name){
 const {byteOffset,byteLength}=doc.bufferViews[images.get(name).bufferView]
 return PNG.sync.read(bin.subarray(byteOffset,byteOffset+byteLength))
}
function paint(name,image){
 for(let i=3;i<image.data.length;i+=4)image.data[i]=255
 const view=doc.bufferViews[images.get(name).bufferView]
 changes.set(view,PNG.sync.write(image,{colorType:2}))
}
function smooth(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
const mix=(a,b,t)=>a.map((c,i)=>Math.round(c+(b[i]-c)*t))
const graphite=[78,78,91],ivory=[255,248,240],ink=[25,22,32]
// Read the existing UV atlas in its rest pose. Project the markings in
// millimetres across chart seams, without editing any vertex attributes.
function attribute(part,key,channels){
 const p=doc.meshes.find(m=>m.name===part).primitives[0]
 const a=doc.accessors[key==='indices'?p.indices:p.attributes[key]]
 const Type=a.componentType===5123?Uint16Array:Float32Array
 return new Type(bin.buffer,bin.byteOffset+doc.bufferViews[a.bufferView].byteOffset+(a.byteOffset||0),channels*a.count)
}
function slot(name,label){
 const image=images.get(name)
 image.name=label
 const index=doc.textures.findIndex(t=>doc.images[t.source]===image)
 doc.textures[index].sampler=0
 return {index}
}

// Frontal half-pattern in the rest coordinates of the wearable S18 (mm).
// The blaze, inner socket, brow arch and temple are one smooth boundary.
// Keep the light area above the tear duct ivory. Signed distance keeps
// the boundary equally soft at the vertical and horizontal tangents.
const mask=[[-3,237]]
for(const [cx,cy,dx,dy,x,y] of [
 [-1.5,241,-.8,242.5,0,242.5],
 ...pattern.foreheadBezierMm
]){
 const [ax,ay]=mask.at(-1)
 for(let i=1;i<=20;i++){
  const t=i/20,s=1-t
  const at=(a,c,d,b)=>a*s**3+3*c*s*s*t+3*d*s*t*t+b*t**3
  mask.push([at(ax,cx,dx,x),at(ay,cy,dy,y)])
 }
}
mask.push([74,182.32],[76,127],[-3,127],mask[0])

// Cubic Hermite profiles. Each knot gives input, value and derivative.
// The side profile uses the height and azimuth shared with spray_s18.py.
function profileAt(profile,h){
 const j=profile.findIndex(p=>p[0]>=h)
 if(j<0)return profile.at(-1)[1]
 if(j===0)return profile[0][1]
 const [a,u,du]=profile[j-1],[b,v,dv]=profile[j]
 const t=(h-a)/(b-a),s=1-t
 return s*s*(1+2*t)*u+t*t*(1+2*s)*v+(b-a)*(du*t*s*s-dv*t*t*s)
}
function maskPaint(x,y){
 if(y<145)return 1
 if(y>244)return 0
 let inside=false,dist=1
 for(let i=1;i<mask.length;i++){
  const [ax,ay]=mask[i-1],[bx,by]=mask[i]
  if((ay<y-1&&by<y-1)||(ay>y+1&&by>y+1))continue
  const dx=bx-ax,dy=by-ay
  if((ay>y)!==(by>y)&&x<ax+(y-ay)*dx/dy)inside=!inside
  const t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
  dist=Math.min(dist,(x-ax-dx*t)**2+(y-ay-dy*t)**2)
 }
 return smooth(-.59,.59,(inside?1:-1)*Math.sqrt(dist))
}
// Brush contours in the open pose. Both tips stay inside the shell
// opening so the ink and the lid fold close together during a blink.
const lash=[
 [21.47,167.16,3.11],[26,177.73,1.94],[31,184.14,.96],[38.9,188.15,0],
 [45,186.44,-.58],[49.6,182.99,-.98],[52.94,179.42,-.46]
]
const waterline=[
 [21.47,167.16,.11],[28.6,167.4,-.07],[36,166.67,0],[42,168.23,.65],
 [46,171.6,1.12],[49.6,176.32,1.39],[52.94,179.42,.54]
]
function eyePaint(x,y){
 const surround=mix(graphite,ivory,maskPaint(x,y))
 const upper=profileAt(lash,x),lower=profileAt(waterline,x)
 const edge=Math.max((y-upper)*(.35+.65*smooth(22,36,x)),lower-y,lash[0][0]-x,x-lash.at(-1)[0])
 const arch=smooth(22,29,x)*smooth(50,42,x)*smooth(-.65,-.1,y-upper)*smooth(2.61,1.45,y-upper)
 return mix(mix(surround,[194,181,180],arch),ink,smooth(.29,-.29,edge))
}

// The paint mask is measured on the fitted hood. oral.py measures the
// lip curve before posture.py advances the skull by 32 mm.
const fittedDepth=mm=>(mm+15)/1.16-15
const restDepth=z=>z-32/1.16
const lipAngle=(x,z)=>Math.atan2(x,z-92)*180/Math.PI
// The first row of oral.lining is the actual cut shared by both lips.
function lipSection(){
 const p=attribute('Mouth','POSITION',3),uv=attribute('Mouth','TEXCOORD_0',2)
 const section=[]
 for(let i=0;i<p.length/3&&uv[2*i]===uv[0];i++){
  if(p[3*i]<0)continue
  const x=p[3*i]*1000/1.19,z=restDepth(fittedDepth(p[3*i+2]*1000))
  section.push([lipAngle(x,z),(p[3*i+1]*1000-1503)/1.15+15])
 }
 if(!section.length||section[0][0]>1||section.at(-1)[0]<85||section.some(([a],i)=>i&&a<=section[i-1][0])){
  throw Error('Expected the ordered S18 lip section')
 }
 return section
}
const rim=lipSection()
function lipHeight(angle){
 const i=rim.findIndex(([a])=>a>=angle)
 if(i<0)return rim.at(-1)[1]
 if(i===0)return rim[0][1]
 const [a,h]=rim[i-1],[b,k]=rim[i]
 return h+(k-h)*(angle-a)/(b-a)
}
// Follow the measured turn around the S18 nose pad in 3D, without
// thresholding its original airbrushed colour at each atlas texel.
function nosePaint(signedX,y,z,skin){
 const x=Math.abs(signedX)
 const back=168+.013*(y-116)**2+.018*Math.max(0,y-120)**3
 const pad=16*(Math.hypot(x/20.2,Math.max(0,108-y)/15.3)-1)
 const edge=Math.max(back-z,pad)
 const notch=Math.hypot((x-9.55)/4.55,(y-103.25-.12*(x-9.55))/3.58)
 const nostril=smooth(1.12,.88,notch)*smooth(167,174,z)
 const spot=Math.hypot((signedX+1.6)/11.6,(y-117.3+.008*x*x+.042*signedX)/2.55)
 const lit=mix([44,40,42],[61,56,59],smooth(101,108,y-.018*x*x))
 const shine=smooth(1.06,.88,spot)*smooth(174,182,z)
 const nose=mix(mix(lit,[106,99,102],shine),[24,21,28],Math.max(nostril,smooth(-1.13,-.42,edge)))
 const shade=smooth(2.75,.6,edge)*smooth(102,95,y)*smooth(.74,1.54,x)
 return mix(mix(skin,[227,210,202],shade),nose,smooth(.55,-.55,edge))
}
function muzzle(signedX,y,z){
 const x=Math.abs(signedX)
 const groove=smooth(1.27,.61,x)*smooth(81,84,y)*smooth(100,95,y)
 if(z>155&&y>88)return nosePaint(signedX,y,z,mix(ivory,ink,groove))
 const angle=lipAngle(x,z)
 if(angle>94||y<71||y>100)return ivory
 // In front projection the upper pad hides the seam. The two visible
 // edges turn at different angles, so give each its own stroke envelope.
 const upper=2.65*smooth(27,42,angle)*smooth(60,48,angle)
 const lower=3.58*smooth(35,60,angle)*smooth(76,64,angle)
 const width=1.1+1.51*smooth(16,0,angle)+.48*smooth(24,43,angle)
 const taper=smooth(92,75,angle)
 const dy=y-lipHeight(angle)
 const line=smooth(.52,-.52,Math.max(dy-upper,-dy-lower)-width*taper)*smooth(92,87,angle)
 const shade=smooth(18,5,angle)*smooth(-5.25,-3.9,dy)*smooth(0,-1.3,dy)
 return mix(mix(ivory,[211,195,193],shade),[34,28,38],Math.max(line,groove))
}

// The rim and concha share the S18 cup. Vary the exposed light edge
// from root to tip and let the darker fold turn under the front ridge.
const earInner=[[233,75.4,-.65],[253,62.6,-.79],[270,47,-1.14],[286,34,0],[302,38.6,.49],[318,48.05,.84],[325,56,2]]
const earOuter=[[233,75.4,.25],[261,78.8,0],[289,75.8,-.21],[310,68.4,-.51],[320,62.1,-.84],[325,56,-2]]
function earPaint(x,y,z,coat){
 const inner=profileAt(earInner,y),outer=profileAt(earOuter,y)
 const d=(outer-inner)/2-Math.hypot(x-(outer+inner)/2,1.67)
 const depth=restDepth(z)
 const cup=smooth(-.68,.68,d)*smooth(6,11,depth)*smooth(36,32,depth)
 const rim=smooth(-.08,1.1,d-.52)
 const fold=smooth(1.03,.96,Math.hypot((x-54+.32*(y-260))/19,(y-260)/20))
 const light=smooth(-.8,.8,6.7+.14*(y-285)-(outer-x))*smooth(248,271,y)
 const shell=mix([244,200,181],[255,241,228],light)
 const under=smooth(-.85,.85,9-.22*(y-277)-(x-inner))*smooth(256,278,y)*smooth(299,279,y)
 const bowl=mix(mix(shell,[255,232,221],under),[217,163,148],fold)
 const weight=.65*smooth(229,238,y)*smooth(333,317,y)
 const ear=mix(coat,mix(bowl,[53,46,54],(1-rim)*weight),cup)
 const root=x-inner
 const cleft=smooth(-6,-5,root)*smooth(1,0,root)*smooth(-.4,1.2,root+.072*(y-236))*smooth(293,282,y)
 return mix(ear,[58,56,68],cleft*smooth(9,32,z)*smooth(88,52,z))
}

// Only the central blaze and the shared S18 side curve divide the coat
// from the ivory cheek. The cheek turns into shade in the MToon pass.
function facePaint(signedX,y,z,r,h,angle){
 const x=Math.abs(signedX)
 const level=smooth(225,264,y+.006*x*x)*smooth(9,54,z)
 const coat=level?mix(graphite,[85,84,98],level):graphite
 const face=z>34&&y>129&&(y<231||(x<16&&y<245&&z>63))
 const side=y<216&&angle>47&&angle<120
 if(face||side){
  const feather=.55+.56*smooth(1625,1700,h)
  const lateral=smooth(-feather,feather,profileAt(pattern.sideHeightMmAngleDegSlope,h)-angle)
  const front=smooth(31,25,angle)
  const white=front?lateral+(maskPaint(x,y)-lateral)*front:lateral
  const color=mix(coat,ivory,white)
  if(y>162&&y<198&&x>21&&x<53&&z>97){
   const high=profileAt(lash,x)
   const tone=smooth(22,29,x)*smooth(53,46,x)
   const arch=smooth(0,.45,y-high)*smooth(2.34,.95,y-high)
   return mix(color,[229,215,209],tone*arch)
  }
  return color
 }
 if(y>228&&x>28)return earPaint(x,y,z,coat)
 if(z>75&&y<145)return muzzle(signedX,y,restDepth(z))
 return mix(coat,ivory,smooth(139,151,r))
}

// The eye opening and the silhouette at three-quarter view nearly meet.
// Fade the inverted hull over the socket, then restore it at the temple.
function hoodControls(x,y,z,angle){
 const socket=Math.hypot((x-36.5)/18.6,(y-176.4-.24*(x-36.5))/13.1)
 const temple=smooth(59,54,x+.62*Math.max(0,y-180))
 const eye=smooth(67,91,z)*smooth(1.7,1.215,socket)*temple
 const lip=smooth(62,115,z)*smooth(27,7,Math.abs(y-84))*smooth(178,137,z)
 const chin=smooth(110,150,z)*smooth(85,61,y)
 const collar=smooth(23,33,y)
 const noseWing=smooth(175,196,z)*smooth(94,102,y)*smooth(128,116,y)*smooth(10,19,x)
 const cheek=smooth(52,23,angle)*smooth(216,183,y)*smooth(50,79,y)*smooth(12,31,x)
 const stroke=(1-.09*cheek)*(1-.87*noseWing)*(1-eye)*(1-.83*lip)*(1-.185*chin)*collar

 // Bias the light threshold independently of the ink. This keeps the
 // whites of both eyes lit without flattening the bridge or the jaw.
 const brow=smooth(65,102,z)*smooth(1.65,.64,Math.hypot((x-43)/18,(y-190)/11))
 const throat=smooth(144,96,z)*smooth(100,57,angle)*smooth(88,60,y)*smooth(19,56,y-.4*x)
 const muzzleLight=smooth(94,159,z)*smooth(50,78,y)*smooth(145,116,y)
 const fill=.38*smooth(101,60,angle)*smooth(44,125,y)
 const lift=Math.max(.91*eye,.72*brow,.62*muzzleLight,.48*smooth(149,214,y),fill)
 const shift=lift*(1-.84*throat)
 return [Math.round(255*shift),Math.round(255*stroke),0,255]
}

function hood(){
 const image=read('Hood'),{width:w,height:h,data}=image
 const pos=attribute('Hood','POSITION',3),uv=attribute('Hood','TEXCOORD_0',2)
 const faces=attribute('Hood','indices',1)
 const marked=new Uint8Array(w*h),contour=new PNG({width:w,height:h})
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2]
  const ax=uv[2*a]*w,ay=uv[2*a+1]*h,bx=uv[2*b]*w,by=uv[2*b+1]*h,cx=uv[2*c]*w,cy=uv[2*c+1]*h
  const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
  if(Math.abs(det)<1e-6)continue
  const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx))
  const y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy))
  for(let j=y0;j<y1;j++)for(let k=x0;k<x1;k++){
   const dx=k+.5-ax,dy=j+.5-ay
   const u=((cy-ay)*dx-(cx-ax)*dy)/det,v=((bx-ax)*dy-(by-ay)*dx)/det
   const index=j*w+k
   if(u<0||v<0||u+v>1||marked[index])continue
   const mm=n=>1000*((1-u-v)*pos[a*3+n]+u*pos[b*3+n]+v*pos[c*3+n])
   const width=mm(0),height=mm(1),depth=mm(2)
   const x=width/1.19,y=(height-1503)/1.15+15,z=fittedDepth(depth)
   const angle=Math.atan2(Math.abs(width),depth-17)*180/Math.PI
   const color=facePaint(x,y,z,data[4*index],height,angle)
   data.set([...color,255],4*index)
   contour.data.set(hoodControls(Math.abs(x),y,z,angle),4*index)
   marked[index]=1
  }
 }
 // Extend colour and line weight into the atlas gutter for mip filtering.
 const pixels=new Uint32Array(data.buffer,data.byteOffset,w*h)
 const weights=new Uint32Array(contour.data.buffer,contour.data.byteOffset,w*h)
 let edge=[]
 for(let i=w;i<marked.length-w;i++){
  if(marked[i]&&(!marked[i-1]||!marked[i+1]||!marked[i-w]||!marked[i+w]))edge.push(i)
 }
 const steps=[1,-1,w,-w]
 for(let pass=0;pass<7;pass++){
  const next=[]
  for(const i of edge)for(const d of steps)if(marked[i+d]===0){
   marked[i+d]=1
   pixels[i+d]=pixels[i]
   weights[i+d]=weights[i]
   next.push(i+d)
  }
  edge=next
 }
 for(let i=0;i<w*h;i++)if(!marked[i])data.set([...graphite,255],4*i)
 paint('Hood',image)
 // Smooth control fields do not need the full 1536 px paint resolution.
 const mask=new PNG({width:w/3,height:h/3})
 const small=new Uint32Array(mask.data.buffer,mask.data.byteOffset,mask.width*mask.height)
 for(let j=0;j<mask.height;j++)for(let i=0;i<mask.width;i++)small[j*mask.width+i]=weights[(3*j+1)*w+3*i+1]
 paint('Satin grain',mask)
 return slot('Satin grain','Hood outline')
}
const outline=hood()

// UV0.u indexes the dark-to-white pigment ramp and UV0.v stores the
// original baked visibility. Keep a restrained second tier in deep folds.
function suit(){
 const width=512,height=96
 const mid=pattern.bibMidpointU
 const color=new PNG({width,height}),shade=new PNG({width,height})
 for(let i=0;i<width;i++)for(let j=0;j<height;j++){
  const white=smooth(mid-.0025,mid+.0025,(i+.5)/width)
  const ao=1-(j+.5)/height
  const shadow=mix([42,40,57],[201,185,181],white)
  const fold=.09*smooth(.16,.22,ao)+.3*smooth(.25,.42,ao)
  color.data.set(mix(mix(graphite,ivory,white),shadow,fold),4*(j*width+i))
  shade.data.set(shadow,4*(j*width+i))
 }
 paint('Bicolor',color)
 paint('Suit AO',shade)
 return slot('Suit AO','Bicolor shade')
}
const suitShade=suit()

// Invert the same 39 x 30 mm UV projection as avatar.py. The two curved
// eye inserts share a mirrored atlas, including the original 0.14 slope.
// Keep the catchlights on the same screen side and behind the moving lids.
function eyes(){
 const image=read('Eyes'),{width,height,data}=image
 const half=width/2
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const blue=i>=half
  const u=39*((i%half+.5)/half-.5)
  const x=blue?u:-u,y=30*(.5-(j+.5)/height)+.14*u
  const r=Math.hypot(x,y)
  const top=blue?[87,129,159]:[130,67,36]
  const bottom=blue?[153,209,233]:[247,165,76]
  const gleam=blue?[213,245,251]:[255,214,126]
  let c=mix(top,bottom,smooth(6,-3.5,y))
  // A single catchlight and a lower crescent stay anchored to the iris.
  const arc=y-.19*x+.31*Math.max(0,Math.abs(x)-5.4)**2
  const crescent=smooth(.83,.14,arc)*smooth(8.95,8.33,r)*smooth(5.33,5.95,r)
  c=mix(c,gleam,.88*crescent)
  c=mix(c,blue?[51,87,117]:[103,52,33],.72*smooth(3.2,4,y+.033*x*x))
  c=mix(c,ink,smooth(5.01,4.73,r)+smooth(8.87,9.13,r))
  const sclera=mix([255,251,246],[199,188,191],smooth(.63,1.19,y+.018*x*x))
  c=mix(c,sclera,smooth(9.85,10.12,r))
  const glint=smooth(2.68,2.38,Math.hypot(x+3.43,(y-3.68)*1.06))
  data.set(mix(c,[255,255,255],glint),4*(j*width+i))
 }
 paint('Eyes',image)
}
eyes()

const lids=read('Lids')
for(let j=0;j<lids.height;j++)for(let i=0;i<lids.width;i++){
 const x=18+37*(i+.5)/lids.width,y=196-38*(j+.5)/lids.height
 lids.data.set(eyePaint(x,y),4*(j*lids.width+i))
}
paint('Lids',lids)

// oral.py stores depth along U. Keep the back teeth in shade so that the
// two rows read as a single arch each when the jaw opens.
const oral=read('Oral')
const bands=[[80,35,52],[141,61,72],[243,123,137],[255,243,227],[19,13,24]]
for(let j=0;j<oral.height;j++)for(let i=0;i<oral.width;i++){
 const row=Math.floor(bands.length*j/oral.height),u=i/oral.width
 const light=row===3 ? .4+.6*smooth(.14,.63,u) : .6+.4*smooth(.04,.54,u)
 oral.data.set(mix(ink,bands[row],light),4*(j*oral.width+i))
}
paint('Oral',oral)
const mouthRamp=slot('Oral','Oral palette')

// The teeth share the oral palette. Use the freed texture for a very
// low-intensity studio reflection in view-normal space.
function studioReflection(){
 const gloss=new PNG({width:128,height:128})
 for(let j=0;j<gloss.height;j++)for(let i=0;i<gloss.width;i++){
  const u=2*(i+.5)/gloss.width-1,v=1-2*(j+.5)/gloss.height
  const r=Math.hypot(u,v)
  const key=smooth(.48,.72,v-.27*u)*smooth(1.04,.95,r)
  const edge=smooth(.86,.97,r)*smooth(.03,.51,u+.23*v)
  const bounce=smooth(.63,.92,-v)*smooth(.55,.03,u)
  const c=Math.round(255*Math.max(.83*key,.8*edge,.16*bounce))
  gloss.data.set([c,c,c,255],4*(j*gloss.width+i))
 }
 paint('Enamel',gloss)
 return slot('Enamel','Studio reflection')
}
const matcap=studioReflection()

const linear=rgb=>rgb.map(v=>(v/255<=.04045?v/3294.6:((v/255+.055)/1.055)**2.4))
const widths={Hood:.00275,Bicolor:.0038,Ink:.001,Metal:.00065,Enamel:.00018}
for(const mat of doc.materials){
 const {name,pbrMetallicRoughness:pbr}=mat
 delete mat.normalTexture
 delete mat.occlusionTexture
 pbr.roughnessFactor=1
 const color=name==='Ink'?linear([42,39,50]):name==='Metal'?linear([113,112,131]):[1,1,1]
 pbr.baseColorFactor=[...color,1]
 const body=name==='Bicolor',head=name==='Hood'
 const depth=body||name==='Eyes'||name==='Lids'?1:name==='Enamel'?.79:.55
 const toon={specVersion:'1.0',shadeColorFactor:head?[.666,.612,.635]:color.map(v=>v*depth),
  shadingShiftFactor:body?-.25:head?-.083:0,shadingToonyFactor:head?.929:.985,giEqualizationFactor:.96}
 if(name==='Enamel')pbr.baseColorTexture=mouthRamp
 if(pbr.baseColorTexture)toon.shadeMultiplyTexture=body?suitShade:pbr.baseColorTexture
 if(head){
  // MToon reads the red channel for lighting bias, green for line width.
  toon.outlineWidthMultiplyTexture=outline
  toon.shadingShiftTexture={...outline,scale:1}
  // Tint the reflection with the coat so the nostrils and ink stay dark.
  toon.matcapTexture=matcap
  toon.matcapFactor=[.118,.086,.066]
  toon.rimMultiplyTexture=pbr.baseColorTexture
  toon.rimLightingMixFactor=.43
 }
 if(body)Object.assign(toon,{parametricRimColorFactor:[.076,.103,.167],parametricRimFresnelPowerFactor:5,rimLightingMixFactor:0})
 if(widths[name])Object.assign(toon,{outlineWidthMode:'worldCoordinates',outlineWidthFactor:widths[name],
  outlineColorFactor:linear([23,21,33]),outlineLightingMixFactor:0})
 mat.extensions={VRMC_materials_mtoon:toon}
}

// Only replace PNG payloads. Copy the intervening bytes, including sparse
// shape keys and inverse bind matrices, without decoding any mesh data.
const align=n=>(n+3)&~3
const parts=[]
let cursor=0,delta=0
for(const view of [...doc.bufferViews].sort((a,b)=>a.byteOffset-b.byteOffset)){
 const start=view.byteOffset
 view.byteOffset+=delta
 const png=changes.get(view)
 if(!png)continue
 const size=align(view.byteLength)
 parts.push(bin.subarray(cursor,start),png,Buffer.alloc(align(png.length)-png.length))
 cursor=start+size
 delta+=align(png.length)-size
 view.byteLength=png.length
}
parts.push(bin.subarray(cursor))
doc.buffers[0].byteLength+=delta
const {flexBake,axillaBake}=doc.meshes.find(m=>m.name==='Suit').extras
for(const bake of [flexBake,axillaBake])bake.bytes=doc.bufferViews[bake.views].byteOffset
// Python exports signed zeroes in some accessor bounds. Preserve them
// through the JS round trip as well as preserving the binary payload.
const json=Buffer.from(JSON.stringify(doc,(_,v)=>Object.is(v,-0)?JSON.rawJSON('-0'):v))
const size=align(json.length)
const length=bin.length+delta
const header=new Uint32Array([0x46546c67,2,size+28+length,size,0x4e4f534a])
const chunk=new Uint32Array([length,0x004e4942])
const vrm=new Blob([header,json,' '.repeat(size-json.length),chunk,...parts])
await writeFile(asset('S18-Husky2-1.0.vrm'),vrm.stream())
console.log(meta.name,vrm.size,'bytes')
