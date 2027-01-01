// Offline VRM inputs in object and texture space. No camera or lights.
import contact from './s18-contact.json' with {type:'json'}

export function contactWeights(name,count) {
  const result=new Float32Array(count)
  const entry=contact[name]
  if(entry?.count!==count)throw Error('Rebake visibility for '+name)
  const data=atob(entry.data)
  let index=0
  for(let i=0;i<data.length;i+=2){
    index+=data.charCodeAt(i)
    const amount=data.charCodeAt(i+1)
    if(amount)result[index++]=amount/255
  }
  return result
}

export const finish={
  // Shared diffuse pigment in sRGB, including the glTF base colour factor.
  charcoalRGB:[70,71,76],
  dark:[1.07,1.10,1.12],
  shell:[1.021,1.086,1.142],
  suit:[1.112,1.185,1.25],
  amber:[.51,.50,.53],
  blue:[.64,.72,.78],
  charcoal:.43,white:.595,nose:.329,pvc:.415,
  noseTiles:3.04
}

export function smooth(lo,hi,x){
  const a=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
  return a*a*(3-2*a)
}

// Tiny moulded islands on the black nose. Bake a periodic height field
// once. Mipmaps average the slopes at normal half-body viewing distances.
export function noseGrain(){
  const size=128,cells=16
  let seed=767
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  const seeds=Array.from({length:cells*cells},()=>[.09+.82*random(),.09+.82*random(),random()])
  const z=new Float32Array(size*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*cells/size,v=y*cells/size
    const cx=Math.floor(u),cy=Math.floor(v)
    let a=4,b=4,level=0
    for(let j=cy-1;j<=cy+1;j++)for(let i=cx-1;i<=cx+1;i++){
      const [dx,dy,h]=seeds[(j+cells)%cells*cells+(i+cells)%cells]
      const d=(u-i-dx)**2+(v-j-dy)**2
      if(d<a){b=a;a=d;level=h}
      else if(d<b)b=d
    }
    const gap=Math.sqrt(b)-Math.sqrt(a)
    z[y*size+x]=smooth(0,.25,gap)*(.81+.19*level)*(1-.44*a)
  }
  const rgba=new Uint8ClampedArray(size*size*4)
  const at=(x,y)=>z[(y+size)%size*size+(x+size)%size]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x)
    rgba[i]=127.5+119*(at(x-1,y)-at(x+1,y))
    rgba[i+1]=127.5+119*(at(x,y-1)-at(x,y+1))
    rgba[i+2]=255*z[i/4]
    rgba[i+3]=255
  }
  return {size,rgba:new Uint8Array(rgba.buffer)}
}

// Area-weighted normal deltas for the moving iris on a curved PVC sheet.
export function gazeNormals(pos,norm,delta,faces){
  const normals=new Float32Array(norm.length)
  const points=pos.map((v,j)=>v+delta[j])
  for(let j=0;j<faces.length;j+=3){
    const x=3*faces[j],y=3*faces[j+1],z=3*faces[j+2]
    const ax=points[y]-points[x],ay=points[y+1]-points[x+1],az=points[y+2]-points[x+2]
    const bx=points[z]-points[x],by=points[z+1]-points[x+1],bz=points[z+2]-points[x+2]
    for(const k of [x,y,z]){
      normals[k]+=ay*bz-az*by
      normals[k+1]+=az*bx-ax*bz
      normals[k+2]+=ax*by-ay*bx
    }
  }
  for(let j=0;j<norm.length;j+=3){
    const length=Math.hypot(normals[j],normals[j+1],normals[j+2])
    for(let k=j;k<j+3;k++)normals[k]=length>0?normals[k]/length-norm[k]:0
  }
  return normals
}
