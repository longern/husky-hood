// Offline paint model. Distances are millimetres on the resting garment.
// The maps encode local material properties, never a light or a view.
import {smooth} from './s18-surface.mjs'

const blend=t=>t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t

// Bicolor's U ramp runs from charcoal (.50) to ivory (.75). Shape the
// live husky only, before applying the spray grain. In the T pose +Z is
// forward and distance from the centreline runs along each outstretched arm.
function ivory(edge,span){
  return .5+.25*Math.max(0,Math.min(1,.46+edge/span))
}

export function suitPigment(x,y,z,base){
  const side=Math.abs(x)
  const sleeve=smooth(238,315,side)
  if(y>=1488&&sleeve===0)return base

  // Turn the white forearm up towards the elbow on its inner face.
  const edge=side-472-.87*(y-1412)+.38*z+15*Math.tanh((z+4)/30)
  const arm=Math.max(.548+.047*smooth(1453,1360,y)*sleeve,ivory(edge,168))
  if(sleeve===1)return arm

  // Widen over the ribs, then taper to a shallow rounded V. Blend back
  // into the authored bib before it meets the hood at the neck.
  const width=-97+181*smooth(700,1057,y)+74*smooth(1080,1356,y)-63*smooth(1356,1475,y)
  const tip=15*smooth(1010,880,y)
  const bib=ivory(width+tip-Math.hypot(side,tip),125+10*smooth(1030,878,y))
  const front=smooth(9,65,z)*smooth(752,826,y)*smooth(212,170,side)
  const chest=mix(base,bib,front)

  // A dark saddle broadens at the shoulders. Silver wraps over the
  // flanks and lightens the inner hind legs, leaving the outer knee dark.
  const back=smooth(44,-62,z)
  const saddle=74+42*smooth(1100,660,y)+63*smooth(1100,1420,y)
  const ribs=smooth(saddle-25,saddle+99,side)*smooth(246,182,side)*smooth(544,941,y)*smooth(1520,1380,y)
  const hip=smooth(45,173,side)*smooth(242,194,side)*smooth(412,758,y)*smooth(1130,958,y)
  const waist=smooth(44,-17,z)*smooth(27,104,side)*smooth(585,1030,y)*smooth(1490,1304,y)
  const silver=.564+.043*Math.max(ribs,.92*hip)+.006*back+.012*waist
  const inner=smooth(145,52,side)*smooth(1010-1.14*side,643-.56*side,y)*smooth(249,447,y)
  const thigh=.564+(.025+.022*back)*inner
  const stocking=368+65*Math.tanh((132-side)/37)+.23*z
  const body=Math.max(chest,silver,thigh,ivory(stocking-y,233))
  return mix(mix(base,body,smooth(1488,1430,y)),arm,sleeve)
}

// A continuous 3D field keeps variations in spray density connected across
// the chart boundaries of the face, arm and chest. Two grid orientations
// avoid streaks parallel to the axes. The table contains signed unit noise.
const field=new Float32Array(64**3)
let seed=7373
for(let i=0;i<field.length;i++){
  seed=Math.imul(1664525,seed)+1013904223>>>0
  field[i]=(seed/4294967296-.5)*Math.sqrt(12)
}
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  const u=blend(x-i),v=blend(y-j),w=blend(z-k)
  const a=i&63,b=(i+1)&63,c=(j&63)<<6,d=((j+1)&63)<<6
  const e=(k&63)<<12,f=((k+1)&63)<<12
  return 1.56*mix(
    mix(mix(field[a|c|e],field[b|c|e],u),mix(field[a|d|e],field[b|d|e],u),v),
    mix(mix(field[a|c|f],field[b|c|f],u),mix(field[a|d|f],field[b|d|f],u),v),w)
}

export function depositedCoat(out,x,y,z,white){
  const a=(2*x+2*y+z)/3,b=(x-2*y+2*z)/3,c=(2*x-y-2*z)/3
  const pass=noise(a/23,b/23,c/23)
  const mist=noise(x/5.3+13,y/5.3,z/5.3)
  const drop=noise(a/1.65,b/1.65+17,c/1.65)
  const fine=noise(x/.69,y/.69,z/.69+8)
  // Vary the pigment around the existing mean. An independent roughness
  // band keeps the reflection from being a copy of the pigment map.
  const density=.25*pass+.31*mist+.49*drop+1.04*fine
  const dry=noise(a/8+12,b/8,c/8-7)
  out.coverage=.47*pass+.52*mist+.82*drop+.30*fine
  out.pigment=1+density*mix(.009,.015,white)
  out.overspray=.022*pass+.027*mist+.016*drop+.015*fine
  out.roughness=.009*dry+.007*mist+.006*fine+
    white*(.016*pass+.009*dry+.013*drop+.008*fine)
}

// A periodic height surface in millimetres. Heights are independent, not
// three unrelated RGB noise channels. Convolve wrapped Gaussian bands,
// then differentiate once at the physical scale of the underlying rubber.
function slopes(size,period,bands,next){
  const n=size*size,z=new Float32Array(n)
  const tmp=new Float32Array(n),level=new Float32Array(n)
  const mm=period/size
  for(const [radius,rms] of bands){
    const sigma=radius/mm,half=Math.ceil(3*sigma)
    const kernel=Array.from({length:2*half+1},(_,i)=>Math.exp(-.5*((i-half)/sigma)**2))
    for(let i=0;i<n;i++){
      next=Math.imul(next,1664525)+1013904223>>>0
      level[i]=next/4294967296-.5
    }
    for(let k=0;k<2;k++){
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        let sum=0
        for(let t=-half;t<=half;t++)sum+=level[y*size+(x+t+size)%size]*kernel[t+half]
        tmp[x*size+y]=sum
      }
      level.set(tmp)
    }
    const avg=level.reduce((a,b)=>a+b,0)/n
    const weight=rms/Math.sqrt(level.reduce((a,b)=>a+(b-avg)**2,0)/n)
    for(let i=0;i<n;i++)z[i]+=(level[i]-avg)*weight
  }
  const dx=new Float32Array(n),dy=new Float32Array(n)
  const at=(x,y)=>z[(y+size)%size*size+(x+size)%size]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    dx[y*size+x]=(at(x-1,y)-at(x+1,y))/(2*mm)
    dy[y*size+x]=(at(x,y-1)-at(x,y+1))/(2*mm)
  }
  return {dx,dy}
}

// Local small-slope plate with a non-flat stress-free shape h0 and
// equibiaxial tension N. Each spatial mode k of the equilibrium satisfies
// (D k^4 + N k^2) h = D k^4 h0. Elastic modulus cancels in N/D.
// Reference thickness comes from the hood. The relaxed RMS values and
// nominal strain are estimates, not a scan or a full garment simulation.
const formingBands=[[18,24,.05],[24,34,.085],[34,49,.13],[49,72,.175],[72,95,.20]]
export function formedSlopes(size,span,{thickness=3,poisson=.49,strain=.0075}={}){
  const dx=new Float32Array(size*size),dy=new Float32Array(size*size)
  const tensionRatio=12*(1+poisson)*strain/(thickness*thickness)
  const step=2*Math.PI/span
  let seed=4379,height2=0,slope2=0
  for(const [lo,hi,rms] of formingBands){
    // Periodic Fourier series. Include only one of each pair k and -k.
    const modes=[],limit=Math.floor(span/lo)
    for(let u=0;u<=limit;u++)for(let v=-limit;v<=limit;v++){
      if(u===0&&v<=0)continue
      const wavelength=span/Math.hypot(u,v)
      if(wavelength>=lo&&wavelength<hi)modes.push([step*u,step*v])
    }
    if(!modes.length)throw Error('Insufficient physical span for the latex spectrum')
    const relaxed=rms*Math.sqrt(2/modes.length)
    for(const [kx,ky] of modes){
      seed=Math.imul(seed,1664525)+1013904223>>>0
      const phase=seed*2*Math.PI/4294967296
      const k2=kx*kx+ky*ky,amplitude=relaxed*k2/(k2+tensionRatio)
      height2+=amplitude*amplitude/2
      slope2+=amplitude*amplitude*k2/2
      // Tangent-space normal is proportional to (-dh/dx, -dh/dy, 1).
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const q=amplitude*Math.sin((kx*x+ky*y)*span/size+phase)
        dx[y*size+x]+=kx*q
        dy[y*size+x]+=ky*q
      }
    }
  }
  return {dx,dy,rms:Math.sqrt(height2),slope:Math.sqrt(slope2)}
}

// Keep the original spray grain intact. Add a much slower forming relief
// on a wider tile, shared across paint colours. All dimensions in mm.
// The low band only needs a coarse grid. Interpolate its derivatives
// before combining slopes so the normal is normalized just once.
export function filmSlopes(size,period){
  const micro=slopes(size,period,[[.31,.015],[.68,.019],[1.55,.019],[4.25,.038]],1519)
  const n=size*2,side=n/4
  const medium=formedSlopes(side,period*2)
  function lift(src){
    const out=new Float32Array(n*n)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/4,v=y/4,i=Math.floor(u),j=Math.floor(v)
      const a=(i+1)%side,b=(j+1)%side
      out[y*n+x]=mix(mix(src[j*side+i],src[j*side+a],u-i),
        mix(src[b*side+i],src[b*side+a],u-i),v-j)
    }
    return out
  }
  return {size:n,micro,dx:lift(medium.dx),dy:lift(medium.dy)}
}

// The hood has one continuous coating, except on the nose. Reuse the same
// relief for the plain areas of different UV islands. Reserve disjoint
// rectangles for the nose so its much smaller cells are still resolved.
// Only translate islands and change the scale uniformly. This preserves
// their tangent frames, winding, chart boundaries and vertex ordering.
export function reliefLayout(uv,triangles,width){
  const root=Uint32Array.from({length:uv.length/2},(_,i)=>i)
  function find(i){
    while(root[i]!==i)i=root[i]=root[root[i]]
    return i
  }
  for(let i=0;i<triangles.length;i+=3){
    const a=find(triangles[i])
    root[find(triangles[i+1])]=root[find(triangles[i+2])]=a
  }
  const charts=new Map()
  const empty=()=>[width,width,0,0]
  function include(b,x,y){
    b[0]=Math.min(b[0],Math.floor(x))
    b[1]=Math.min(b[1],Math.floor(y))
    b[2]=Math.max(b[2],Math.ceil(x))
    b[3]=Math.max(b[3],Math.ceil(y))
  }
  const island=Array.from(root,(_,i)=>{
    const id=find(i)
    if(!charts.has(id))charts.set(id,{id,bounds:empty(),nose:null})
    const chart=charts.get(id)
    include(chart.bounds,width*uv[2*i],width*uv[2*i+1])
    return chart
  })
  const mask=new Uint32Array(width*width)
  function mark(i,vertex,w){
    if(w>0)mask[i]=(island[vertex].id<<8)|w
  }
  const area=([x,y,r,b])=>(r-x)*(b-y)
  const move=([x,y,r,b],u,v)=>[x+u,y+v,r+u,b+v]
  const hit=([x,y,r,b],[i,j,s,t])=>x<s+2&&i<r+2&&y<t+2&&j<b+2
  const range=d=>Array.from({length:Math.floor(d/4)},(_,i)=>2+i*4)
    .sort((x,y)=>Math.abs(x-d/2)-Math.abs(y-d/2))
  const list=[...charts.values()].sort((a,b)=>area(b.bounds)-area(a.bounds))
  function place(span){
    const surfaces=[],reserved=[]
    for(const chart of list){
      const [l,t,r,b]=chart.bounds
      const xs=range(span-r+l),ys=range(span-b+t)
      let found=false
      search:for(const y of ys)for(const x of xs){
        const box=move(chart.bounds,x-l,y-t)
        if(reserved.some(m=>hit(m,box)))continue
        if(chart.nose){
          const patch=move(chart.nose,x-l,y-t)
          if(surfaces.some(other=>hit(other,patch)))continue
          reserved.push(patch)
        }
        surfaces.push(box)
        chart.x=x-l
        chart.y=y-t
        found=true
        break search
      }
      if(!found)return false
    }
    return true
  }
  function pack(grain){
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const chart=charts.get(mask[i]>>>8)
      include(chart.nose??=empty(),i%width+.5,Math.floor(i/width)+.5)
    }
    let span=width/2
    while(!place(span)){
      span+=32
      if(span>width)throw Error('Recheck the hood unwrap and relief clearances')
    }
    for(let i=0;i<island.length;i++){
      grain[2*i]=(width*uv[2*i]+island[i].x)/span
      grain[2*i+1]=(width*uv[2*i+1]+island[i].y)/span
    }
    return {mask,span,patches:list.filter(c=>c.nose),width}
  }
  return {pack,mark,data:mask}
}
