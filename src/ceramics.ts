import {
  BufferGeometry, CatmullRomCurve3, Color, type Texture, DoubleSide, Euler, Float32BufferAttribute,
  LatheGeometry, Matrix3, Matrix4, MeshPhongMaterial, Quaternion,
  SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three/webgpu'
import { bound } from './layout.ts'
import { finishes } from './turning.ts'
import { foodMaps, tiles, type Surface } from './surfaces.ts'

export type V = [number,number,number]
export const tau=Math.PI*2
export const vec=([x,y,z]:V)=>new Vector3(x,y,z)
export function sequence(key:string) {
  let a=1779033703
  for (let i=0;i<key.length;i++) a=Math.imul(a^key.charCodeAt(i),3432918353)
  return ()=> {
    a=(Math.imul(a,1664525)+1013904223)>>>0
    return a/4294967296
  }
}

const colorCache=new Map<string,Color>()
export function ink(hex:string) {
  if (!colorCache.has(hex)) colorCache.set(hex,new Color(hex))
  return colorCache.get(hex)!
}
const transform=(center:V,size:V,rotation:V)=>new Matrix4().compose(
  vec(center), new Quaternion().setFromEuler(new Euler(...rotation,'YXZ')), vec(size))
export type Paint = (x:number,y:number,z:number,u:number,v:number)=>Color
const unit=[new SphereGeometry(1,8,6),new SphereGeometry(1,16,10),new SphereGeometry(1,24,18)]

// Bake transformed shapes and local colour variations into one indexed mesh
// per course. The soup, noodles and toppings share a single GPU draw call.
export class Clay {
  positions:number[]=[]
  normals:number[]=[]
  colors:number[]=[]
  indices:number[]=[]
  uv:number[]=[]
  surface:Surface='plain'
  textured:boolean
  fine:boolean
  constructor(fine:boolean,textured=false) { this.fine=fine; this.textured=fine&&textured }
  add(geometry:BufferGeometry,color:string|Paint,matrix?:Matrix4,shade=true) {
    const offset=this.positions.length/3
    const {position,normal,uv}=geometry.attributes
    const index=geometry.index
    const p=new Vector3(), n=new Vector3()
    const normalMatrix=matrix?new Matrix3().getNormalMatrix(matrix):null
    const constant=typeof color==='string'? ink(color):null
    const tile=tiles[this.surface]
    // SphereGeometry shifts a pole by half a segment. Our coarsest sphere
    // has eight sectors, so leave 1/16 of its UV width on both sides plus
    // a four-percent gutter for mipmaps inside each material tile.
    const startU=tile%4+.09+(offset%37)*.00313
    const startV=Math.floor(tile/4)+.046+(offset%43)*.0033
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      n.fromBufferAttribute(normal,i)
      const c=constant ?? (color as Paint)(p.x,p.y,p.z,uv.getX(i),uv.getY(i))
      if(matrix && normalMatrix) {p.applyMatrix4(matrix);n.applyNormalMatrix(normalMatrix)}
      const ao=shade ? .72+.28*bound(n.y*1.14+.39,0,1) : 1
      this.positions.push(p.x,p.y,p.z)
      this.normals.push(n.x,n.y,n.z)
      this.colors.push(c.r*ao,c.g*ao,c.b*ao)
      if(this.textured)this.uv.push((startU+.7*uv.getX(i))*.25,(startV+.768*uv.getY(i))*.25)
    }
    for(let j=0;j<(index?.count??position.count);j++) this.indices.push(offset+(index?index.getX(j):j))
  }
  // A deformable sheet. Opposite edges may share a smooth seam without
  // sharing UVs, so grain can run continuously around a closed cross-section.
  patch(cols:number,rows:number,shape:(u:number,v:number)=>V,color:string|Paint,wrapU=false,wrapV=false) {
    const g=new BufferGeometry(),pos:number[]=[],uv:number[]=[],idx:number[]=[]
    const width=cols+1
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols, v=j/rows
      const [x,y,z]=shape(u,v)
      pos.push(x,y,z)
      uv.push(u,v)
      if(i<cols&&j<rows){
        const a=j*width+i, b=a+width
        idx.push(a,a+1,b,b,a+1,b+1)
      }
    }
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const n=g.getAttribute('normal')
    const seam=(i:number,j:number)=>{
      const x=n.getX(i)+n.getX(j),y=n.getY(i)+n.getY(j),z=n.getZ(i)+n.getZ(j)
      const k=1/(Math.hypot(x,y,z)||1)
      n.setXYZ(i,x*k,y*k,z*k)
      n.setXYZ(j,x*k,y*k,z*k)
    }
    if(wrapU)for(let j=0;j<=rows;j++)seam(j*width,j*width+cols)
    if(wrapV)for(let i=0;i<=cols;i++)seam(i,i+rows*width)
    this.add(g,color)
    g.dispose()
  }
  blob(center:V,radii:V,color:string|Paint,rotation:V=[0,0,0],quality=0) {
    this.add(unit[this.fine ? quality : 0],color,transform(center,radii,rotation))
  }
  chunk(center:V,radii:V,color:string|Paint,rotation:V=[0,0,0],round=.31,wave=0) {
    // Rounded rectangular pieces with optional crinkles on the cut edges.
    const shape=unit[this.fine?1:0].clone()
    const pos=shape.getAttribute('position')
    const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v)<1e-6?0:Math.abs(v),round)
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i), v=pos.getY(i), w=pos.getZ(i)
      const r=1+wave*.44*Math.sin(8*u+11*w+7*v)
      pos.setXYZ(i,power(u)*r,power(v)+wave*(Math.sin(u*9+w*4)+.6*Math.cos(w*10)),power(w)*r)
    }
    shape.computeVertexNormals()
    this.add(shape,color,transform(center,radii,rotation))
    shape.dispose()
  }
  rope(points:V[],radius:number,color:string|Paint,segments=18,sides=7,flat=1,loop=false) {
    const curve=new CatmullRomCurve3(points.map(vec),loop)
    const g=new TubeGeometry(curve,segments,radius,sides,loop)
    if(flat!==1){
      const pos=g.getAttribute('position')
      for(let i=0;i<=segments;i++){
        const center=curve.getPointAt(i/segments)
        for(let j=i*(sides+1);j<(i+1)*(sides+1);j++) pos.setY(j,center.y+(pos.getY(j)-center.y)*flat)
      }
      g.computeVertexNormals()
    }
    this.add(g,color)
    g.dispose()
  }
  lathe(pairs:number[][],color:string|Paint,segments=this.fine?100:42,matrix?:Matrix4) {
    const g=new LatheGeometry(pairs.map(([x,y])=>new Vector2(x,y)),segments)
    this.add(g,color,matrix,false)
    g.dispose()
  }
  // Approximate occlusion under ingredients and between adjacent strands.
  // A small local height field is baked only once when the recipe is built.
  season(){
    const positions=this.positions, normals=this.normals, colors=this.colors
    const span=this.fine?139:61, n=span+16
    const index=(x:number,z:number)=> (8+Math.round((x+1)*.5*span))+n*(8+Math.round((z+1)*.5*span))
    const heights=new Float32Array(n*n)
    for(let i=0;i<positions.length;i+=3){
      const y=positions[i+1]
      if(y<.006||y>.515)continue
      const q=index(positions[i],positions[i+2])
      if(heights[q]<y)heights[q]=y
    }
    const stencil=[1,-1,n,-n,2+2*n,2-2*n,2*n-2,-2*n-2,5,-5,n*5,-n*5]
    const speck=sequence('pepper')
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2]
      if(y>.515) continue
      let occlusion=0
      const q=index(x,z)
      for (const step of stencil)occlusion+=bound(((heights[q+step]||0)-y-.005)*12,0,1)
      const k=(1-.74*occlusion/stencil.length)*(.78+speck()*.25)
      const shade=bound(1+.3*Math.min(0,normals[i+1]),.56,1)
      colors[i]*=k
      colors[i+1]*=k*shade
      colors[i+2]*=k*k*.42+k*.58
    }
  }
  finish() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3))
    if(this.textured)g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

export { porcelainBody } from './turning.ts'
export function glazes(map:Texture) {
  const maps=foodMaps()
  const distant=new MeshPhongMaterial({
    vertexColors:true,side:DoubleSide,specular:'#574230',shininess:46
  })
  const food=new MeshPhongMaterial({
    vertexColors:true,side:DoubleSide,specular:'#948372',shininess:88,
    map:maps.grain,normalMap:maps.relief,specularMap:maps.gloss,
    normalScale:new Vector2(.84,.84)
  })
  const base=new MeshPhongMaterial({vertexColors:true,side:DoubleSide,specular:'#463421',shininess:38})
  return {...maps,...finishes(map),food,distant,base}
}
