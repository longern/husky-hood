// Rest-space measurements in millimetres on the S18 hood. Sweep closed
// cross-sections so the silhouette bends over instead of ending in a cone.
import {BackSide,BufferGeometry,Color,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,Vector3} from 'three'
import {MToonNodeMaterial} from '@pixiv/three-vrm-materials-mtoon/nodes'

const {sin,cos,PI}=Math
function section(rows,t){
 const v=Math.min(t*(rows.length-1),rows.length-1)
 const i=Math.min(Math.floor(v),rows.length-2),f=v-i
 const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)]
 return b.map((p,k)=>p+.5*f*(c[k]-a[k]+f*(2*a[k]-5*p+4*c[k]-d[k]+f*(3*(p-c[k])+d[k]-a[k]))))
}

function felt(color){
 const material=new MToonNodeMaterial({color,shadeColorFactor:new Color(color)})
 const ink=new MToonNodeMaterial({
  isOutline:true,side:BackSide,outlineWidthMode:'worldCoordinates',
  outlineWidthFactor:.0065,outlineColorFactor:new Color(0x21130d),outlineLightingMixFactor:0
 })
 return [material,ink]
}

export function santaHat(illustrated=false){
 const group=new Group()
 group.name='Santa hat'
 const velvet=illustrated?felt(0xe23542):new MeshStandardMaterial({color:0xc6172d,roughness:.86,vertexColors:true})
 const fleece=illustrated?felt(0xfffcf6):new MeshStandardMaterial({color:0xfff8ed,roughness:.98,vertexColors:true})
 let seed=85
 const rand=()=>((seed=16807*seed%2147483647)/2147483647)-.5
 function surface(cols,rows,material,point){
  const geo=new BufferGeometry(),positions=[],colors=[],indices=[]
  for(let j=0;j<=rows;j++){
   for(let i=0;i<cols;i++){
    const [x,y,z,c]=point(2*PI*i/cols,j/rows)
    positions.push(x,y-1592,z-19)
    colors.push(c,c,c)
    const a=j*cols+i,b=j*cols+(i+1)%cols
    if(j)indices.push(a-cols,a,b-cols,b-cols,a,b)
   }
  }
  geo.setAttribute('position',new Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  if(illustrated){
   geo.addGroup(0,indices.length,0)
   geo.addGroup(0,indices.length,1)
  }
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,material)
  mesh.castShadow=mesh.receiveShadow=!illustrated
  group.add(mesh)
  return mesh
 }
 // Left seam (x,y), right seam (x,y), centre depth, half-depth.
 const crown=[
  [-105,1761,105,1761,32,130],[-107,1800,108,1797,33,128],
  [-103,1828,105,1826,34,112],[-92,1857,100,1851,36,99],
  [-76,1882,96,1871,38,86],[-53,1907,96,1886,40,74],
  [-23,1932,101,1891,41,61],[15,1951,107,1890,43,51],
  [58,1959,111,1884,47,43],[99,1953,113,1875,50,36],
  [133,1931,115,1864,55,30],[151,1896,120,1854,61,24],
  [156,1864,130,1842,69,16],[152,1837,140,1830,76,7],
  [148,1823,147,1823,78,1]
 ]
 surface(96,62,velvet,(a,t)=>{
  const [l,h,r,b,z,d]=section(crown,t)
  const f=sin(a*5+4*t)+.53*sin(a*9-8*t)+.25*sin(a*15+2*t)
  const ripple=sin(54*t+2.1*cos(a)+.8*sin(4*a))*Math.exp(-((t-.18)**2)/.019)
  const k=illustrated?1:1+.031*f+.037*ripple
  return [(l+r+(r-l)*cos(a)*k)/2,(h+b+(b-h)*cos(a)*k)/2+3*f*(1-t)+20*sin(a)*Math.max(0,1-4*t),
    z+sin(a)*d*k,.91+.043*f+.052*ripple+.045*rand()]
 })
 // Round the cuff under the edge and into the skull on both sides.
 const cuff=[[79,102,-18],[96,123,-25],[108,135,-24],[115,141,-16],
  [117,142,-4],[116,141,11],[112,137,20],[104,130,24],[92,115,19]]
 const brim=surface(216,32,fleece,(a,t)=>{
  const [w,d,v]=section(cuff,t)
  const nap=illustrated?0:1.35*rand()+.7*sin(39*a+7*t)+.62*cos(23*a-5*t)
  return [(w+nap)*cos(a),1766+v+17*sin(a)-5*cos(a)+1.6*cos(4*a)+nap,
    33+(d+nap)*sin(a),.87+.13*rand()+.038*nap]
 })
 if(illustrated){
  // The expanded cuff intersects both crown and forehead. Draw its ink
  // first so only the silhouette survives. Keep the pompom's ink separate.
  const ink=fleece[1].clone()
  ink.depthWrite=false
  brim.material=[fleece[0],ink]
  brim.renderOrder=-1
 }
 surface(96,54,fleece,(a,t)=>{
  const lat=(t-.5)*PI
  const k=illustrated?35:35+2.7*rand()+sin(13*a+17*t)*cos(lat)+1.4*cos(7*a-23*t)*cos(lat)
  return [148+k*cos(a)*cos(lat),1815+k*sin(lat),80+k*sin(a)*cos(lat),.89+.16*rand()]
 })
 return group
}

// Raw bones include the avatar author’s bind orientation. Cancel it once,
// before the first pose, so a hat rotates with either VRM convention.
export function headwear(rig){
 const head=rig.vrm.humanoid.getRawBoneNode('head')
 head.updateWorldMatrix(true,false)
 const bind=head.matrixWorld.clone().invert()
 const origin=head.getWorldPosition(new Vector3())
 const scale=rig.frame ? (rig.frame.top-origin.y)/224 : .001
 let hat
 return type=>{
  if(!hat&&type==='santa'){
   hat=santaHat(rig.illustrated)
   hat.scale.setScalar(rig.hat?.scale??scale)
   hat.position.copy(origin)
   // Seat the cuff between the two ear roots, clear of the brim of the forelock.
   if(rig.hat){
    hat.position.add(new Vector3(...rig.hat.offset))
    hat.rotateZ(rig.hat.roll)
   }
   hat.applyMatrix4(bind)
   head.add(hat)
  }
  if(hat)hat.visible=type==='santa'
 }
}
