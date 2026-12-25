// Build the standalone MToon variant of the published S18 VRM.
// Run node model/live/husky2.mjs after exporting a new S18.
import {readFile,writeFile} from 'node:fs/promises'
import {PNG} from 'pngjs'
import pattern from '../husky-pattern.json' with {type:'json'}

const asset=file=>new URL('../../live/'+file,import.meta.url)
const source=await readFile(asset('S18-Live-1.0.vrm'))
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

// Original eye openings in the S18 mask. The upper and lower strips
// share the same columns, including both fixed corners of the eye.
const lidUV=attribute('Eyelids','TEXCOORD_0',2)
function eyelid(x,row){
 const first=row*17*69*2
 const u=(x-18)/37
 let i=first
 while(i<first+134&&lidUV[i+2]<u)i+=2
 const f=(u-lidUV[i])/(lidUV[i+2]-lidUV[i])
 return 196-38*((1-f)*lidUV[i+1]+f*lidUV[i+3])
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

// Cubic Hermite profile shared with spray_s18.py. Ordinate is the
// fitted height in mm, value is azimuth, slope is degrees per mm.
const profile=pattern.sideHeightMmAngleDegSlope
function sideAngle(h){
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
function outerCorner(x,y){
 const wing=(x-46)/10,edge=y-179.5-5*wing
 const lash=Math.max(edge-4.8*(1-wing),-edge-2.8*(1-wing))
 return smooth(.5,-.5,lash)*smooth(43,47,x)
}
function liner(x,y){
 const upper=y-eyelid(x,0),lower=eyelid(x,1)-y
 const width=1.8+2.4*smooth(23,42,x)
 const edge=Math.max(upper-width,lower-1.08,22.8-x,x-51.1)
 return smooth(.3,-.3,edge)
}
function eyePaint(x,y){
 const surround=mix(graphite,ivory,maskPaint(x,y))
 return mix(surround,ink,Math.max(liner(x,y),outerCorner(x,y)*smooth(48,50,x)))
}

// Follow the split from oral.py, then hand the ends of the line over to
// the upturned corners already in the S18 print.
function muzzle(x,y,z,r,g){
 if(z>178&&y>91){
  const highlight=smooth(1.08,.9,Math.hypot(x/14,(y-115.8+.018*x*x)/2.35))*smooth(202,209,z)
  const nose=mix(mix([47,43,53],ink,smooth(31,14,g)),[84,81,95],highlight)
  return mix(ivory,nose,smooth(143,112,r))
 }
 const angle=Math.atan2(x,z-92)*180/Math.PI
 const crease=82.35-.33*angle+.76*Math.max(0,angle-18)
 const line=smooth(1.29,.5,Math.abs(y-crease))*smooth(32,22,angle)
 const groove=smooth(1.4,.7,x)*smooth(80,83,y)*smooth(100,95,y)
 return mix(ivory,ink,Math.max(line,groove,smooth(139,76,r)))
}

// Palette breaks and line weights travel with the mask. A full-width
// inverted hull would leave a second fixed eyelid over the moving one.
function facePaint(x,y,z,r,g,h,angle){
 let color=mix(graphite,ivory,smooth(139,151,r))
 const face=z>34&&y>129&&(y<231||(x<16&&y<245&&z>63))
 const side=y<216&&angle>47&&angle<120
 if(face||side){
  const feather=.55+.56*smooth(1625,1700,h)
  const lateral=smooth(-feather,feather,sideAngle(h)-angle)
  const front=smooth(31,25,angle)
  const white=front?lateral+(maskPaint(x,y)-lateral)*front:lateral
  color=mix(graphite,ivory,white)
  if(face)color=mix(color,ink,outerCorner(x,y))
 }else if(y>223&&r-g>8){
  const ear=mix([249,228,213],[212,172,160],smooth(1,-1,x-51-.31*(y-289)))
  color=mix(color,ear,smooth(8,12,r-g)*smooth(128,154,r))
 }else if(z>75&&y<145){
  color=muzzle(x,y,z,r,g)
 }
 const eye=smooth(50,76,z)*smooth(1.6,1,Math.hypot((x-37)/22,(y-179)/17))
 const lip=smooth(89,121,z)*smooth(16,4,Math.abs(y-80))
 const collar=smooth(23,33,y)
 return [...color,Math.round(255*(1-eye)*(1-.8*lip)*collar),Math.round(255*eye)]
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
   const width=Math.abs(mm(0)),height=mm(1),depth=mm(2)
   const x=width/1.19,y=(height-1503)/1.15+15,z=(depth+15)/1.16-15
   const angle=Math.atan2(width,depth-17)*180/Math.PI
   const [red,green,blue,stroke,lift]=facePaint(x,y,z,data[4*index],data[4*index+1],height,angle)
   data.set([red,green,blue,255],4*index)
   contour.data.set([lift,stroke,0,255],4*index)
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
  const top=blue?[24,56,121]:[121,50,16]
  const bottom=blue?[72,192,255]:[255,170,29]
  const gleam=blue?[160,239,255]:[255,224,98]
  let c=mix(top,bottom,smooth(5,-5,y))
  c=mix(c,gleam,.75*smooth(-4,-7,y)*smooth(9,7,r))
  c=mix(c,ink,smooth(5.1,4.75,r)+smooth(8.65,9.15,r))
  c=mix(c,y>4?[202,202,218]:[255,251,246],smooth(9.8,10.15,r))
  const glint=Math.max(smooth(1.92,1.58,Math.hypot(x+2.4,y-3.3)),smooth(.86,.55,Math.hypot(x-3.8,y+3.9)))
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
const oral=read('Oral')
const bands=[[32,19,31],[115,46,62],[235,105,128],[255,246,222],[19,13,24]]
for(let j=0;j<oral.height;j++)for(let i=0;i<oral.width;i++){
 const band=bands[Math.floor(5*j/oral.height)]
 oral.data.set(mix(ink,band,.7+.3*smooth(.16,.58,i/oral.width)),4*(j*oral.width+i))
}
paint('Oral',oral)
paint('Enamel',oral)

const linear=rgb=>rgb.map(v=>(v/255<=.04045?v/3294.6:((v/255+.055)/1.055)**2.4))
const widths={Hood:.00275,Bicolor:.0038,Ink:.001,Metal:.00065,Enamel:.00045}
for(const mat of doc.materials){
 const {name,pbrMetallicRoughness:pbr}=mat
 delete mat.normalTexture
 delete mat.occlusionTexture
 pbr.roughnessFactor=1
 const color=name==='Ink'?linear([42,39,50]):name==='Metal'?linear([113,112,131]):[1,1,1]
 pbr.baseColorFactor=[...color,1]
 const body=name==='Bicolor',head=name==='Hood'
 const depth=body||name==='Eyes'||name==='Lids'?1:name==='Enamel'?.79:.55
 const toon={specVersion:'1.0',shadeColorFactor:head?[.49,.45,.5]:color.map(v=>v*depth),
  shadingShiftFactor:body?-.25:head?-.06:0,shadingToonyFactor:.985,giEqualizationFactor:.96}
 if(pbr.baseColorTexture)toon.shadeMultiplyTexture=body?suitShade:pbr.baseColorTexture
 if(head){
  // MToon reads the red channel for lighting bias, green for line width.
  toon.outlineWidthMultiplyTexture=outline
  toon.shadingShiftTexture={...outline,scale:1}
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
