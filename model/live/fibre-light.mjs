// Keep the key separate for moving shadows. Project the other softboxes
// into the same spherical harmonic basis as the indirect studio light.
import {Vector3} from 'three/webgpu'
import {positionWorld,vec3,vec4} from 'three/tsl'
import room from './studio-bake.json' with {type:'json'}

const key=room.panels.find(([name])=>name==='Key')
let probes

// Two central samples, near the floor and at shoulder height. Integrate
// the panels once on first use, so no extra volume reads reach the GPU.
function fillProbes(){
 const [nx,ny]=room.size
 const step=room.hi.map((v,i)=>(v-room.lo[i])/(room.size[i]-1))
 const point=(axis,i)=>room.lo[axis]+i*step[axis]
 const [ix,,iz]=room.lo.map((v,i)=>Math.round(-v/step[i]))
 const cells=[0,ny-2].map(j=>{
  const p=new Vector3(point(0,ix),point(1,j),point(2,iz))
  return {p,a:[...room.sh[ix+nx*(j+ny*iz)]]}
 })
 const dir=new Vector3(),sample=new Vector3()
 const steps=6
 for(const panel of room.panels){
  if(panel===key)continue
  const [,pos,aim,w,h,radiance]=panel
  const centre=new Vector3(...pos)
  const normal=new Vector3(...aim).sub(centre).normalize()
  const u=new Vector3(normal.z,0,-normal.x).normalize()
  const v=new Vector3().crossVectors(normal,u)
  const power=radiance*w*h/(Math.PI*steps*steps)
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
   sample.copy(centre).addScaledVector(u,((i+.5)/steps-.5)*w).addScaledVector(v,((j+.5)/steps-.5)*h)
   for(const {p,a} of cells){
    dir.subVectors(sample,p)
    const d2=dir.lengthSq()
    const {x,y,z}=dir.normalize()
    const weight=power*Math.max(0,-normal.dot(dir))/Math.max(d2,1e-6)
    // Clamped cosine through band two, as in bake_studio.py.
    a[0]+=.25*weight
    a[1]+=.5*weight*x
    a[2]+=.5*weight*y
    a[3]+=.5*weight*z
    a[4]+=.9375*weight*x*y
    a[5]+=.9375*weight*y*z
    a[6]+=.9375*weight*z*x
    a[7]+=.234375*weight*(x*x-z*z)
    a[8]+=.078125*weight*(3*y*y-1)
   }
  }
 }
 return cells
}

function fill({x,y,z}){
 probes??=fillProbes()
 const [low,high]=probes
 const h=positionWorld.y.sub(low.p.y).div(high.p.y-low.p.y).clamp().toVar()
 const blend=k=>h.mix(vec4(...low.a.slice(k,k+4)),vec4(...high.a.slice(k,k+4)))
 const linear=blend(0).dot(vec4(1,x,y,z))
 const quadratic=blend(4).dot(vec4(x.mul(y),y.mul(z),z.mul(x),x.mul(x).sub(z.mul(z))))
 return linear.add(quadratic).add(h.mix(low.a[8],high.a[8]).mul(y.mul(y).mul(3).sub(1))).max(0)
}

export function fibreLight(n){
 const [,position,aim,w,h,power]=key
 const area=w*h/Math.PI
 const delta=vec3(...position).sub(positionWorld).toVar()
 const d2=delta.dot(delta).max(1e-6).toVar()
 const dir=delta.mul(d2.inverseSqrt()).toVar()
 const cos=dir.dot(vec3(...position).sub(vec3(...aim)).normalize()).max(0)
 // A panel straddling the local horizon still illuminates part of the
 // lock. Smooth max(n·l, 0) over the angular width of an equal-area disc.
 const cosine=n.dot(dir).toVar()
 const width=d2.add(area).inverseSqrt().mul(Math.sqrt(area)).toVar()
 const lambert=cosine.max(0).add(width.sub(cosine.abs()).max(0).pow2().div(width.mul(4)))
 const direct=lambert.mul(cos).mul(.88*power*area).div(d2.add(area)).toVar()
 const incident=vec3(fill(n).mul(.78).add(direct)).toVar()
 return {dir,cosine,direct,incident}
}
