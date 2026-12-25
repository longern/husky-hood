import * as T from 'three/webgpu'
import {studioEnvironment} from './studio-light.mjs'
import {Fn, attribute, cameraPosition, float, mix, normalView, normalWorld, positionView,
 positionViewDirection, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3} from 'three/tsl'

// The atlas follows the original two 39 x 30 mm eye patches. The same UVs
// follow look-direction morphs. All highlights are calculated from light angles.
const encode=t=>t<.0031308?12.92*t:1.055*Math.pow(t,1/2.4)-.055
const clamp=t=>Math.max(0,Math.min(1,t)),smooth=(a,b,x)=>{let s=clamp((x-a)/(b-a));return s*s*(3-2*s)}
const combine=(a,b,s)=>a.map((v,i)=>v+(b[i]-v)*s)
const {sin,cos}=Math

function irisTexture(shiba) {
 const w=384,h=120,pixels=new Uint8Array(4*w*h)
 for(let i=0;i<w*h;i++){
   const ix=i%w,iy=Math.floor(i/w),side=ix<w/2?-1:1
   const u=(ix%(w/2)+.5)/(w/2),x=side*39*(u-.5),y=30*(.5-(iy+.5)/h)+.14*x*side
   const r=Math.hypot(x,y),p=Math.atan2(y,x)
   pixels[i*4+3]=255
   if(r>9.6){
     pixels.set([36,27,27],4*i)
     continue
   }
   const z=(r-4.37)/5.09
   const phase=p+.019*sin(p*14+3.2*z)+.009*cos(p*27+1.7*z)
   const streaks=.11*sin(62*phase+2.3*z)+.085*cos(97*phase-2.9*z)+.072*sin(145*phase+3*z)+.06*cos(25*phase+5*z)
   const fl=.052*sin(52*phase)+.067*cos(21*phase)+.039*sin(15*p)
   const cool=!shiba&&side>0
   let col=combine(cool?[.026,.047,.064]:[.064,.018,.004],cool?[.195,.323,.436]:[.358,.135,.028],smooth(-.26,.52,z+fl))
   col=combine(col,cool?[.412,.508,.56]:[.553,.268,.084],smooth(.32,.83,z+fl))
   const lum=(.32+.74*smooth(5.5,-4,y))*(1+streaks+.07*cos(p*14+r*4)+.047*sin(p*256+r*9))*(1-.62*smooth(3,8,y))
   col=col.map(c=>c*lum*.93)
   col=combine(col,[.009,.009,.010],smooth(.64,1,z+.36*fl))
   col=combine(col,[.0025,.003,.004],smooth(4.99,4.32,r-.07*sin(p*43)))
   const strands=.4*cos(34*phase+.31*sin(r*2.4))+.36*cos(63*phase+.79*cos(27*p)+.35*r)+.24*sin(102*phase-r)
   const lower=smooth(1.75,-5.55,y),collarette=smooth(4.1,5.85,r+strands*.44)*smooth(8.96,6.4,r+strands*.57)
   const pattern=(1+.28*strands+.092*cos(r*5.3+strands*2.6))*(.70+lower*.60)
   const scattered=(cool?[.155,.145,.131]:[.135,.059,.018])
   col=col.map((c,k)=>c*(.94+.095*lower)+scattered[k]*pattern*collarette)
   col=combine(col,[.004,.0045,.005],smooth(4.9,4.1,r))
   col=combine(col,[.018,.011,.011],smooth(8.59,9.37,r))
   if(shiba)col=combine(col,col.map((v,k)=>v*[.29,.31,.43][k]),smooth(3.9,5,r))
   for(let k=0;k<3;k++)pixels[4*i+k]=Math.round(255*encode(clamp(col[k])))
 }
 const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat)
 tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

export function cornealReflection(material,openness){
 const base=T.MeshPhysicalNodeMaterial.prototype.setupLightingModel
 material.setupLightingModel=function(builder){
   const model=base.call(this,builder),rect=model.directRectArea
   model.directRectArea=function(args,builder){
     const key=args.lightNode.light.name==='Key'
     const light=vec3(0).toVar(),diff=vec3(0).toVar()
     rect.call(this,{...args,reflectedLight:{directSpecular:light,directDiffuse:diff}},builder)
     // Shape the radiance profile within the emitter, using reflection angles.
     const dir=args.lightPosition.add(args.halfHeight.mul(.39)).sub(positionView).normalize()
     const reflected=positionViewDirection.negate().reflect(normalView)
     const radiance=dir.dot(reflected).max(0).pow(69)
     const profile=key?radiance.mul(5.85).add(.049):radiance.mul(.69).add(.055)
     args.reflectedLight.directSpecular.addAssign(light.mul(profile).mul(openness.mul(.45).add(.55)))
     args.reflectedLight.directDiffuse.addAssign(diff.mul(openness.mul(.41).add(.59)))
   }
   return model
 }
}

// The two UV islands touch at u=.5. Use the side of the face, including
// VRM0's reversed bind axes, even for samples on that shared boundary.
// The shader and corneal normals must use exactly the same coordinates.
function irisLayout(geometry,sign){
 const {position,uv:atlas,normal}=geometry.attributes
 if(position?.count!==2050||atlas?.count!==position.count||normal?.count!==position.count)return
 const data=new Float32Array(3*position.count)
 const counts=[0,0]
 for(let i=0;i<position.count;i++){
   const side=sign*position.getX(i)>0?1:0
   const u=2*atlas.getX(i)-side,v=atlas.getY(i)
   if(!(u>=0&&u<=1&&v>=0&&v<=1))return
   counts[side]++
   data[3*i]=(u-.5)*39
   data[3*i+1]=(.5-v)*30+.14*data[3*i]
   data[3*i+2]=side
 }
 if(counts[0]!==counts[1])return
 return new T.BufferAttribute(data,3)
}

// Each S18 eyelid is a strip of 17 rows. Reconstruct the columns from
// their lateral coordinate and sort within them, independently of indices.
function lidLayout(lid,sign){
 const geo=lid.geometry,{position,uv:atlas}=geo.attributes
 if(position?.count!==4692||atlas?.count!==position.count||!geo.morphTargetsRelative)return
 const data=new Float32Array(2*position.count)
 const columns=[new Map(),new Map()]
 for(let i=0;i<position.count;i++){
   const x=sign*position.getX(i),group=columns[x>0?1:0]
   const key=Math.round(Math.abs(x)*1e5)
   if(!group.has(key))group.set(key,[])
   group.get(key).push(i)
 }
 const contours=[]
 for(const [side,group] of columns.entries()){
   const name=side?'blinkLeft':'blinkRight'
   const delta=geo.morphAttributes.position?.[lid.morphTargetDictionary?.[name]]
   if(group.size!==69||delta?.count!==position.count)return
   const contour=[]
   for(const ids of group.values()){
     if(ids.length!==34)return
     ids.sort((a,b)=>position.getY(a)-position.getY(b))
     const top=ids[17]
     const y=position.getY(top)
     const shared=y===position.getY(ids[16])
     for(const [row,i] of ids.entries()){
       const distance=row<17?16-row:row-17
       data[2*i]=distance/16
       // The two coincident endpoints at a corner have no unique order.
       data[2*i+1]=shared&&distance===0 ? .5 : Number(row>=17)
     }
     contour.push({x:Math.abs(position.getX(top)),y,closed:y+delta.getY(top)})
   }
   contours.push(contour.sort((a,b)=>a.x-b.x))
 }
 return {edge:new T.BufferAttribute(data,2),contours}
}

// Store the open and closed upper edges of both eyes in one 1 KiB
// linear lookup. The horizontal coordinate is head-space distance from
// the midline, so the shadow stays on the lid as the iris moves under it.
function lidProfile(contours){
 const width=256,pixels=new Uint8Array(4*width)
 const minX=Math.min(...contours.map(c=>c[0].x))
 const span=Math.max(...contours.map(c=>c.at(-1).x))-minX
 const heights=contours.flat().flatMap(p=>[p.y,p.closed])
 const minY=Math.min(...heights),range=Math.max(...heights)-minY
 if(!(span>0&&range>0))return
 for(const [side,curve] of contours.entries()){
   let j=1
   for(let i=0;i<width;i++){
     const x=minX+span*i/(width-1)
     while(j<curve.length-1&&x>curve[j].x)j++
     const a=curve[j-1],b=curve[j],t=clamp((x-a.x)/(b.x-a.x))
     const encodeHeight=(lo,hi)=>Math.round(255*(lo+t*(hi-lo)-minY)/range)
     pixels[4*i+2*side]=encodeHeight(a.y,b.y)
     pixels[4*i+2*side+1]=encodeHeight(a.closed,b.closed)
   }
 }
 const map=new T.DataTexture(pixels,width,1)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return {map,minX,span,minY,range}
}

function fitEyelids(lid,edge){
 const original=lid.material
 lid.geometry.setAttribute('fromLidEdge',edge)
 const a=attribute('fromLidEdge','vec2')
 const rim=smoothstep(.009,.117,a.x)
 const lidMaterial=new T.MeshPhysicalNodeMaterial({name:'Lid edge',map:original.map,side:original.side,ior:1.43})
 // The lid is a continuation of the hood inside the socket. Match the
 // soft key visibility and the local room return on both surfaces.
 lidMaterial.setupEnvironment=studioEnvironment
 lidMaterial.receivedShadowNode=Fn(([shadow])=>shadow.mul(.58).add(.42))
 // The same linear white balance as the surrounding pale hood paint.
 const base=texture(original.map,uv()).rgb.mul(vec3(1.065,1.107,1.146))
 const inner=vec3(.011,.007,.006)
 const outer=mix(base,vec3(.31,.251,.193),.09).mul(mix(float(.764),float(.705),a.y))
 const lip=smoothstep(.0,.17,a.x).mul(smoothstep(.17,.41,a.x).oneMinus())
 const highlight=lip.mul(.022)
 const mottling=mix(float(.58),float(.97),smoothstep(.03,.23,a.x))
 const slope=mix(float(1.),float(.57),smoothstep(.24,.96,a.x))
 lidMaterial.colorNode=mix(inner,outer.mul(slope).mul(mottling),rim).add(vec3(1.,.89,.76).mul(highlight))
 lidMaterial.roughnessNode=mix(float(.25),float(.438),rim)
 lid.material=lidMaterial
 original.dispose()
}

// Only S18's split iris atlas and eyelid strips use this optical model.
export function fitEyes(root,head,legacy,shiba=false) {
 const eyes=root.getObjectByName('Eyes'),lid=root.getObjectByName('Eyelids')
 if(!eyes?.isMesh||!lid?.isMesh||!lid.material?.map||!lid.morphTargetInfluences)return
 const sign=legacy?-1:1
 const coords=irisLayout(eyes.geometry,sign),layout=lidLayout(lid,sign)
 if(!coords||!layout)return
 const profile=lidProfile(layout.contours)
 if(!profile)return
 const n=eyes.geometry.attributes.normal,R=11.38
 for(let i=0;i<n.count;i++){
   const x=(2*coords.getZ(i)-1)*coords.getX(i),y=coords.getY(i)
   const z=Math.sqrt(Math.max(.16*R*R,R*R-x*x-y*y))
   const len=Math.hypot(x,y,z)
   n.setXYZ(i,sign*x/len,y/len,sign*z/len)
 }
 n.needsUpdate=true
 eyes.geometry.setAttribute('irisLocal',coords)
 const origin=uniform(head.getWorldPosition(new T.Vector3()))
 const restY=origin.value.y
 const ax=uniform(new T.Vector3()),ay=uniform(new T.Vector3()),az=uniform(new T.Vector3())
 const blink=uniform(new T.Vector2()),orientation=new T.Quaternion()
 const original=eyes.material
 const map=irisTexture(shiba)
 const eye=new T.MeshPhysicalNodeMaterial({name:'Eyes',map,ior:1.376,side:original.side})
 // Intersect the ray refracted at the virtual cornea with the iris plane.
 // Each eye has its own half-atlas and mirror orientation.
 const p=uv(),local=attribute('irisLocal','vec3')
 const side=local.z,sg=side.mul(2).sub(1)
 const uvx=local.x,uvy=local.y
 const radius=vec2(uvx,uvy).length()
 const depth=smoothstep(4.,11.5,radius).oneMinus().mul(2.85)
 const ray=positionWorld.sub(cameraPosition).normalize().refract(normalWorld,1/1.376)
 const advance=depth.div(ray.dot(az).negate().max(.35))
 const dx=ray.dot(ax).mul(sg).mul(advance),dy=ray.dot(ay).mul(advance)
 const offset=vec2(dx.div(78),dx.mul(.14).sub(dy).div(30))
 const iris=texture(map,p.add(offset)).rgb
 // Evaluate the moving surface against the actual eyelid contour, not
 // the moving atlas. Convert the gap to the original eye sheet's mm.
 const relative=positionWorld.sub(origin)
 const lateral=relative.dot(ax).abs().sub(profile.minX).div(profile.span)
 const width=profile.map.image.width
 const sampleX=lateral.mul(width-1).add(.5).div(width)
 const edges=texture(profile.map,vec2(sampleX,.5))
 const edge=mix(edges.rg,edges.ba,side)
 const closure=mix(blink.x,blink.y,side)
 const margin=mix(edge.x,edge.y,closure).mul(profile.range).add(profile.minY-restY)
 const gap=margin.sub(relative.dot(ay)).mul(1000/1.15)
 // The open upper rim sits 7.56 mm above the centre in the source print.
 const line=float(7.56).sub(gap)
 const openness=smoothstep(.4,8.1,line).oneMinus()
 const low=smoothstep(.65,6.2,uvy.negate())
 const glint=smoothstep(1.2,5.2,radius).mul(smoothstep(7.8,9.2,radius).oneMinus())
 const shadow=smoothstep(-4.9,6.4,line)
 const annulus=smoothstep(7.3,9.6,radius)
 const diffusion=shadow.mul(-.64).add(1.19).mul(annulus.mul(-.41).add(1))
 eye.colorNode=iris.mul(openness.mul(.26).add(.74)).mul(diffusion).mul(shiba?vec3(1,.91,.87):mix(vec3(.988,.93,.93),vec3(.67,.79,.91),side))
 const scatter=shiba?vec3(.019,.005,.002):mix(vec3(.035,.011,.002),vec3(.035,.063,.081),side)
 eye.colorNode=eye.colorNode.add(scatter.mul(glint).mul(low.mul(.75).add(.17)))
 eye.colorNode=eye.colorNode.add(vec3(.010,.012,.014).mul(smoothstep(3.9,4.8,radius).oneMinus()).mul(shadow))
 eye.specularIntensity=1.39
 eye.roughness=.133
 cornealReflection(eye,openness)
 eye.receivedShadowNode=Fn(([shadow])=>shadow.mul(.24).add(.76))
 eyes.material=eye
 original.map?.dispose()
 original.dispose()
 eye.addEventListener('dispose',()=>profile.map.dispose())
 fitEyelids(lid,layout.edge)
 const weight=name=>lid.morphTargetInfluences[lid.morphTargetDictionary[name]]??0
 return ()=>{
   head.getWorldPosition(origin.value)
   head.getWorldQuaternion(orientation)
   ax.value.set(sign,0,0).applyQuaternion(orientation)
   ay.value.set(0,1,0).applyQuaternion(orientation)
   az.value.set(0,0,sign).applyQuaternion(orientation)
   blink.value.set(weight('blinkRight'),weight('blinkLeft'))
 }
}

// The cylinder sits behind a rolled edge. Estimate its overhang directly
// from the hood and the centre of each print. The projected aperture
// follows the deformed lid; no gaze or expression threshold is involved.
export function sheetAperture(root,head) {
 const eyes=root.getObjectByName('Eyes'),lid=root.getObjectByName('Eyelids')
 const shell=root.getObjectByName('Hood')?.geometry?.attributes?.position
 if(!shell||!eyes?.isMesh||!lid?.morphTargetInfluences||!head)return
 const coords=irisLayout(eyes.geometry,1),layout=lidLayout(lid,1)
 if(!coords||!layout)return
 const centre=eyes.geometry.attributes.position
 let reach=0,count=0
 for(let i=0;i<coords.count;i++){
   if(Math.abs(coords.getX(i))>.01||Math.abs(coords.getY(i))>.01)continue
   const column=layout.contours[coords.getZ(i)]
   const x=centre.getX(i),y=centre.getY(i),z=centre.getZ(i)
   const radius=(column.at(-1).x-column[0].x)*.5
   let front=z
   for(let j=0;j<shell.count;j++){
     const h=shell.getY(j)-y
     if(h>0&&h<radius&&Math.abs(shell.getX(j)-x)<radius*.1)front=Math.max(front,shell.getZ(j))
   }
   reach+=front-z
   count++
 }
 if(!count||reach<=0)return
 const profile=lidProfile(layout.contours)
 if(!profile)return
 const origin=uniform(head.getWorldPosition(new T.Vector3())),restY=origin.value.y
 const ax=uniform(new T.Vector3()),ay=uniform(new T.Vector3())
 const blink=uniform(new T.Vector2()),orientation=new T.Quaternion()
 const relative=positionWorld.sub(origin)
 const lateral=relative.dot(ax)
 const side=lateral.greaterThan(0).select(float(1),float(0))
 const width=profile.map.image.width
 const x=lateral.abs().sub(profile.minX).div(profile.span).mul(width-1).add(.5).div(width)
 const edges=texture(profile.map,vec2(x,.5))
 const edge=mix(edges.rg,edges.ba,side)
 const closure=mix(blink.x,blink.y,side)
 const margin=mix(edge.x,edge.y,closure).mul(profile.range).add(profile.minY-restY)
 const gap=margin.sub(relative.dot(ay)).max(0)
 const visible=gap.div(vec2(gap,reach/count).length())
 const weight=name=>lid.morphTargetInfluences[lid.morphTargetDictionary[name]]??0
 return {
   eyes,visible,
   update(){
     head.getWorldPosition(origin.value)
     head.getWorldQuaternion(orientation)
     ax.value.set(1,0,0).applyQuaternion(orientation)
     ay.value.set(0,1,0).applyQuaternion(orientation)
     blink.value.set(weight('blinkRight'),weight('blinkLeft'))
   },
   dispose:()=>profile.map.dispose()
 }
}
