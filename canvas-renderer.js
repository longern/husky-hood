// Canvas 2D fallback for viewers without WebGPU or WebGL 2. This draws the
// same indexed GLBs and uses the same perspective camera and OrbitControls.
// All of the hood and mannequin meshes are authored in world coordinates.
import { Matrix4, Vector3 } from 'three/webgpu'

const srgb = new Uint8ClampedArray(4097)
for (let i = 0; i <= 4096; i++) {
  const x = i / 4096
  srgb[i] = 255 * (x < .0031308 ? 12.92*x : 1.055*x**(1/2.4) - .055)
}
const encode = x => srgb[Math.min(4096, Math.max(0, Math.round(x * 4096)))]

export class CanvasRenderer {
  backend = { isCPU: true }
  shadowMap = {}
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.ratio = 1
    this.vertices = new Float32Array(0)
  }
  setPixelRatio(ratio) { this.ratio = ratio }
  setSize(width, height) {
    const scale = Math.min(Math.max(this.ratio, 1.6), Math.sqrt(2200000 / (width*height)))
    const w = this.canvas.width = Math.ceil(width * scale)
    const h = this.canvas.height = Math.ceil(height * scale)
    this.canvas.style.width = width + 'px'
    this.canvas.style.height = height + 'px'
    this.frame = this.ctx.createImageData(w,h)
    this.depth = new Float32Array(w*h)
    this.layer = null
  }
  setAnimationLoop(fn) {
    cancelAnimationFrame(this.id)
    if (!fn) return
    const loop = time => {
      fn(time)
      this.id = requestAnimationFrame(loop)
    }
    this.id = requestAnimationFrame(loop)
  }
  render(scene,camera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const solid=[], clear=[], lights=[]
    let floor, hemi
    scene.traverseVisible(o=>{
      if (o.isHemisphereLight) hemi=o
      if (o.isDirectionalLight) {
        const dir = o.position.clone().sub(o.target.position).normalize()
        lights.push({dir, color:o.color, power:o.intensity/Math.PI})
      }
      if (!o.isMesh || !o.material.colorWrite) return
      if (o.material.map) { floor = o; return }
      if (o.material.transparent) clear.push(o)
      else solid.push(o)
    })
    const {width:w,height:h,data:pixels} = this.frame
    const z = this.depth
    z.fill(0)
    pixels.fill(0)
    const draw = (o,buffer,depth) => {
      const mvp = new Matrix4().multiplyMatrices(vp,o.matrixWorld)
      const count = o.geometry.attributes.position.count
      if (this.vertices.length < count*6) this.vertices = new Float32Array(count*6)
      project(this.vertices,o,mvp.elements,w,h,lights,camera.position,hemi)
      const {start, count: length} = o.geometry.drawRange
      const indices = o.geometry.index.array.subarray(start, start + length)
      rasterize(this.vertices,indices,w,h,buffer,depth,o.material.wireframe)
    }
    for (const o of solid) draw(o,pixels,z)
    if (clear.length) {
      // Resolve only the nearest wall of the latex, then blend once over
      // the opaque head. The zipper belongs to this same layer.
      if (!this.layer) this.layer = {color:new Uint8ClampedArray(w*h*4),depth:new Float32Array(w*h)}
      const {color,depth} = this.layer
      depth.fill(0)
      for (const o of clear) draw(o,color,depth)
      const alpha = clear[0].material.opacity
      for (let i=0; i<z.length; i++) {
        if (depth[i] <= z[i]) continue
        const k=4*i, a=pixels[k+3] ? alpha : 1
        for (let c=0; c<3; c++) pixels[k+c] += a*(color[k+c]-pixels[k+c])
        if (!pixels[k+3]) pixels[k+3] = 255*alpha
      }
    }
    const ctx = this.ctx
    ctx.putImageData(this.frame,0,0)
    if (floor) {
      const p = floor.position.clone().project(camera)
      const scale = .2*h*camera.projectionMatrix.elements[5]/camera.position.distanceTo(floor.position)
      ctx.save()
      ctx.globalCompositeOperation='destination-over'
      ctx.translate((1+p.x)*w*.5,(1-p.y)*h*.5)
      ctx.scale(scale,scale*(.055+.52*Math.abs(camera.matrixWorld.elements[9])))
      const shade=ctx.createRadialGradient(0,0,0,0,0,1)
      shade.addColorStop(0,'#0003')
      shade.addColorStop(1,'#0000')
      ctx.fillStyle=shade
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
  }
}

// Gouraud shading. Positions use reciprocal clip W as depth. All supported
// camera presets and zoom limits keep the entire model in front of the eye.
function project(v,mesh,m,w,h,lights,eye,hemi) {
  const {position,normal,color} = mesh.geometry.attributes
  const p=position.array, n=normal.array, mat=mesh.material, tint=mat.color
  const view = eye.clone().sub(new Vector3(0,.17,.03)).normalize()
  const sky = hemi.color.clone().multiplyScalar(hemi.intensity/Math.PI)
  const ground = hemi.groundColor.clone().multiplyScalar(hemi.intensity/Math.PI)
  const a2 = Math.max(.001,mat.roughness**4)
  const sources = lights.map(l=>({...l, half:l.dir.clone().add(view).normalize()}))
  for (let i=0,j=0,k=0; i<position.count; i++,j+=3,k+=6) {
    const x=p[j], y=p[j+1], z=p[j+2]
    const d = 1/(m[3]*x + m[7]*y + m[11]*z + m[15])
    v[k]   = (1+(m[0]*x + m[4]*y + m[8]*z + m[12])*d)*w*.5-.5
    v[k+1] = (1-(m[1]*x + m[5]*y + m[9]*z + m[13])*d)*h*.5-.5
    v[k+2] = d
    if (mat.isMeshBasicMaterial) {
      v[k+3]=encode(tint.r); v[k+4]=encode(tint.g); v[k+5]=encode(tint.b)
      continue
    }
    const nx=n[j],ny=n[j+1],nz=n[j+2]
    const nv = Math.max(.05,nx*view.x+ny*view.y+nz*view.z)
    const up = .5+.5*ny
    let r=ground.r+(sky.r-ground.r)*up, g=ground.g+(sky.g-ground.g)*up
    let b=ground.b+(sky.b-ground.b)*up, spec=0
    for (let t=0; t<sources.length; t++) {
      const {dir,half,color:light,power} = sources[t]
      const nl=nx*dir.x+ny*dir.y+nz*dir.z
      if (nl<=0) continue
      const lambert=nl*power
      r+=lambert*light.r
      g+=lambert*light.g
      b+=lambert*light.b
      const nh=Math.max(0,nx*half.x+ny*half.y+nz*half.z)
      const den=1+nh*nh*(a2-1)
      spec+=.01*a2*lambert/(den*den*(nl*nv+.08))
    }
    v[k+3]=encode(r*tint.r*(color?color.getX(i):1)+spec)
    v[k+4]=encode(g*tint.g*(color?color.getY(i):1)+spec)
    v[k+5]=encode(b*tint.b*(color?color.getZ(i):1)+spec)
  }
}

// Projected winding is reversed because the canvas Y axis points down.
// Interpolate vertex colors in screen space over the densely sampled surface.
function rasterize(v,index,w,h,pixels,depth,wire) {
  for (let i=0; i<index.length; i+=3) {
    const a=6*index[i], b=6*index[i+1], c=6*index[i+2]
    const ax=v[a], ay=v[a+1], bx=v[b], by=v[b+1], cx=v[c], cy=v[c+1]
    const dx=bx-ax, dy=by-ay, ex=cx-ax, ey=cy-ay
    const area=dy*ex-dx*ey
    if (area<=0) continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)))
    const x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)))
    const y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
    if (x0>x1 || y0>y1) continue
    const inv=1/area
    const edge=wire ? .55*Math.sqrt(Math.max(dx*dx+dy*dy,ex*ex+ey*ey)) : 0
    for (let y=y0; y<=y1; y++) {
      let s=(y-ay)*ex-(x0-ax)*ey, t=(x0-ax)*dy-(y-ay)*dx
      for (let x=x0; x<=x1; x++,s-=ey,t+=dy) {
        const u=area-s-t
        if (s<0 || t<0 || u<0 || (wire && Math.min(s,t,u)>edge)) continue
        const idx=y*w+x
        const z=(v[a+2]*u + v[b+2]*s + v[c+2]*t)*inv
        if (z<=depth[idx]) continue
        depth[idx]=z
        const k=idx*4
        pixels[k]   = (v[a+3]*u + v[b+3]*s + v[c+3]*t)*inv
        pixels[k+1] = (v[a+4]*u + v[b+4]*s + v[c+4]*t)*inv
        pixels[k+2] = (v[a+5]*u + v[b+5]*s + v[c+5]*t)*inv
        pixels[k+3] = 255
      }
    }
  }
}
