// NHWC, four channels per lane group. All offsets count vec4s. A single
// compute pass can reuse transient storage across ordered dispatches.
export const kernels = /* wgsl */ `
struct Layer {
 a:u32, b:u32, y:u32, count:u32,
 iw:u32, ih:u32, ic:u32, channels:u32,
 ow:u32, oh:u32, oc:u32, outputs:u32,
 k:u32, stride:u32, pad:u32, activation:u32,
 bias:u32, op:u32, flags:u32, bc:u32
}
@group(0) @binding(0) var<storage,read_write> t:array<vec4f>;
@group(0) @binding(1) var<storage,read> w:array<vec4f>;
@group(0) @binding(2) var<uniform> p:Layer;

fn activate(v:vec4f)->vec4f {
 if(p.activation==3u){return clamp(v,vec4f(0),vec4f(6));}
 if(p.activation==1u){return max(v,vec4f(0));}
 return v;
}
fn origin(pixel:u32)->vec2i {
 return vec2i(i32(pixel%p.ow),i32(pixel/p.ow))*i32(p.stride)-vec2i(i32(p.pad));
}
fn outside(xy:vec2i)->bool {
 return any(xy<vec2i(0)) || xy.x>=i32(p.iw) || xy.y>=i32(p.ih);
}
fn addr(xy:vec2i)->u32 {return p.a+(u32(xy.y)*p.iw+u32(xy.x))*p.ic;}
fn block(x:vec4f,j:u32)->vec4f {
 return x.x*w[j]+x.y*w[j+1u]+x.z*w[j+2u]+x.w*w[j+3u];
}
// Reuse each 4x4 weight block for four adjacent pixels in the 1x1 layers.
@compute @workgroup_size(64)
fn point(@builtin(global_invocation_id) id:vec3u) {
 let c=id.x%p.oc;
 let pixel=(id.x/p.oc)*4u;
 let size=p.ow*p.oh;
 if(pixel>=size){return;}
 var a=w[p.bias+c];var b=a;var d=a;var e=a;
 for(var i=0u;i<p.ic;i++){
  let j=p.b+(i*p.oc+c)*4u;
  let x=p.a+pixel*p.ic+i;
  a+=block(t[x],j);
  if(pixel+1u<size){b+=block(t[x+p.ic],j);}
  if(pixel+2u<size){d+=block(t[x+p.ic*2u],j);}
  if(pixel+3u<size){e+=block(t[x+p.ic*3u],j);}
 }
 let y=p.y+pixel*p.oc+c;
 t[y]=activate(a);
 if(pixel+1u<size){t[y+p.oc]=activate(b);}
 if(pixel+2u<size){t[y+p.oc*2u]=activate(d);}
 if(pixel+3u<size){t[y+p.oc*3u]=activate(e);}
}
@compute @workgroup_size(64)
fn spatial(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=p.count){return;}
 let c=i%p.oc;
 let start=origin(i/p.oc);
 var acc=w[p.bias+c];
 for(var j=0u;j<p.k*p.k;j++){
  let xy=start+vec2i(i32(j%p.k),i32(j/p.k));
  if(outside(xy)){continue;}
  let x=addr(xy);
  for(var k=0u;k<p.ic;k++){
   acc+=block(t[x+k],p.b+((j*p.ic+k)*p.oc+c)*4u);
  }
 }
 t[p.y+i]=activate(acc);
}
@compute @workgroup_size(64)
fn depth(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=p.count){return;}
 let c=i%p.oc;
 let start=origin(i/p.oc);
 var acc=w[p.bias+c];
 for(var j=0u;j<p.k*p.k;j++){
  let xy=start+vec2i(i32(j%p.k),i32(j/p.k));
  if(!outside(xy)){acc+=t[addr(xy)+c]*w[p.b+j*p.oc+c];}
 }
 t[p.y+i]=activate(acc);
}
fn clamped(xy:vec2i,c:u32)->vec4f {
 return t[addr(clamp(xy,vec2i(0),vec2i(i32(p.iw)-1,i32(p.ih)-1)))+c];
}
@compute @workgroup_size(64)
fn imageOp(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=p.count){return;}
 let c=i%p.oc;
 let xy=origin(i/p.oc);
 var value=vec4f(0);
 switch p.op {
  case 17u:{
   value=max(max(clamped(xy,c),clamped(xy+vec2i(1,0),c)),
             max(clamped(xy+vec2i(0,1),c),clamped(xy+vec2i(1),c)));
  }
  case 34u:{if(c<p.ic && !outside(xy)){value=t[addr(xy)+c];}}
  case 5u:{value=t[addr(xy/2)+c+(u32(xy.y%2)*2u+u32(xy.x%2))*p.oc];}
  case 23u:{
   let src=(vec2f(xy)+.5)*.5-.5;
   let q=vec2i(floor(src));
   let f=fract(src);
   value=mix(mix(clamped(q,c),clamped(q+vec2i(1,0),c),f.x),
             mix(clamped(q+vec2i(0,1),c),clamped(q+vec2i(1),c),f.x),f.y);
  }
  case 39u:{
   let col=xy.x;
   for(var lane=0u;lane<4u;lane++){
    let row=c*4u+lane;
    if(row<p.iw){value[lane]=t[p.a+row*p.ic+u32(col)/4u][u32(col)%4u];}
   }
  }
  default:{}
 }
 t[p.y+i]=value;
}
// Axis reductions are confined to small vectors or the final 7x7 hand map.
@compute @workgroup_size(64)
fn reduce(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=p.count){return;}
 var v=vec4f(0);
 if(p.flags==1u){
  for(var j=0u;j<p.iw*p.ih;j++){v+=t[p.a+j*p.ic+i];}
  v/=f32(p.iw*p.ih);
 }else{
  var sum=0.;
  for(var j=0u;j<p.ic;j++){
   let x=t[p.a+i*p.ic+j];
   for(var k=0u;k<4u;k++){if(j*4u+k<p.channels){sum+=x[k];}}
  }
  v=vec4f(select(sum,sum/f32(p.channels),p.op==40u));
 }
 t[p.y+i]=v;
}
@compute @workgroup_size(64)
fn element(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=p.count){return;}
 let pixel=i/p.oc;
 var x=t[p.a+pixel*p.ic+i%p.ic];
 if(p.channels==1u){x=vec4f(x.x);}
 var r=x;
 var b=vec4f(0);
 if(p.bc>0u){
  let groups=(p.bc+3u)/4u;
  let j=p.b+select(pixel*groups,0u,(p.flags&1u)!=0u)+i%groups;
  if((p.flags&2u)!=0u){b=w[j];}else{b=t[j];}
  if(p.bc==1u){b=vec4f(b.x);}
 }
 switch p.op {
  case 0u:{r=x+b;}
  case 14u:{r=1./(1.+exp(-x));}
  case 18u:{r=x*b;}
  case 19u:{r=max(vec4f(0),x);}
  case 41u:{r=x-b;}
  case 42u:{r=x/max(b,vec4f(1e-9));}
  case 54u:{r=max(x,vec4f(0))+b*min(x,vec4f(0));}
  case 59u:{r=-x;}
  case 75u:{r=sqrt(x);}
  case 76u:{r=inverseSqrt(x);}
  case 99u:{r=(x-b)*(x-b);}
  default:{}
 }
 t[p.y+i]=activate(r);
}
// Pose coordinates are five contiguous scalars per point. Each thread
// writes two private vec4s, avoiding overlapping writes at block edges.
fn coord(i:u32)->f32 {return t[p.a+i/4u][i%4u];}
@compute @workgroup_size(64)
fn refine(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;
 if(i>=p.count){return;}
 let j=i*5u;
 var xy=vec2f(coord(j),coord(j+1u));
 let centre=vec2i(floor(xy*.25));
 var sum=0.;
 var peak=0.;
 var weighted=vec2f(0);
 for(var y=max(0,centre.y-3);y<=min(63,centre.y+3);y++){
  for(var x=max(0,centre.x-3);x<=min(63,centre.x+3);x++){
   let logit=t[p.b+u32(y*64+x)*10u+i/4u][i%4u];
   let value=1./(1.+exp(-logit));
   peak=max(peak,value);
   sum+=value;
   weighted+=vec2f(f32(x),f32(y))*value;
  }
 }
 if(peak>=.5){xy=weighted*(4./sum);}
 t[p.y+2u*i]=vec4f(xy,coord(j+2u),coord(j+3u));
 t[p.y+2u*i+1u]=vec4f(coord(j+4u),0,0,0);
}
@compute @workgroup_size(64)
fn token(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;
 if(i>=p.count){return;}
 if(i<p.oc){t[p.y+i]=w[p.b+i];}else{t[p.y+i]=t[p.a+i-p.oc];}
}
`

export const cropShader = /* wgsl */ `
struct Crop {centre:vec2f, axis:vec2f, size:u32, signedInput:u32, offset:u32, black:u32}
@group(0) @binding(0) var<storage,read_write> t:array<vec4f>;
@group(0) @binding(1) var image:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var<uniform> p:Crop;
@compute @workgroup_size(8,8)
fn crop(@builtin(global_invocation_id) id:vec3u){
 if(any(id.xy>=vec2u(p.size))){return;}
 let local=(vec2f(id.xy)+.5)/f32(p.size)-.5;
 let uv=(p.centre+p.axis*local.x+vec2f(-p.axis.y,p.axis.x)*local.y)/vec2f(textureDimensions(image));
 var rgb=textureSampleLevel(image,filtering,uv,0.).rgb;
 if(p.black!=0u && (any(uv<vec2f(0))||any(uv>vec2f(1)))){rgb=vec3f(0);}
 if(p.signedInput!=0u){rgb=rgb*2.-1.;}
 t[p.offset+id.y*p.size+id.x]=vec4f(rgb,0);
}
`
