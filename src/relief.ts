import type { Clay,V } from './ceramics.ts'
import { bound } from './layout.ts'

// Rasterize just the part inside the rim in bowl coordinates. The field is
// used both to seat small toppings and to bake contact shadows into the mesh.
// It does not move with the camera, and does not require a per-frame shadow pass.
const n=224, border=14, pitch=n+border*2, origin=pitch/2
const cell=(x:number)=>Math.round(x*n/2+origin)
const index=(x:number,z:number)=>cell(x)+pitch*cell(z)
export class Bed {
  private heights=new Float32Array(pitch*pitch).fill(-.4)
  private cursor=0
  clay:Clay
  constructor(clay:Clay){this.clay=clay;this.update()}

  update(){
    const {positions:p,indices}=this.clay
    const heights=this.heights
    for(let k=this.cursor;k<indices.length;k+=3){
      const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3
      const ya=p[a+1],yb=p[b+1],yc=p[c+1]
      if(Math.min(ya,yb,yc)>.49 || Math.max(ya,yb,yc)<-.3)continue
      const x0=p[a]*n*.5+origin, z0=p[a+2]*n*.5+origin
      const x1=p[b]*n*.5+origin, z1=p[b+2]*n*.5+origin
      const x2=p[c]*n*.5+origin, z2=p[c+2]*n*.5+origin
      const left=Math.max(1,Math.ceil(Math.min(x0,x1,x2))), right=Math.min(pitch-2,Math.max(x0,x1,x2))
      const top=Math.max(1,Math.ceil(Math.min(z0,z1,z2))), bottom=Math.min(pitch-2,Math.max(z0,z1,z2))
      if(left>right||top>bottom)continue
      const dx=x1-x0,dz=z1-z0,ex=x2-x0,ez=z2-z0,det=dx*ez-dz*ex
      if(Math.abs(det)<1e-7)continue
      for(let z=top;z<=bottom;z++) for(let x=left;x<=right;x++){
        const u=((x-x0)*ez-(z-z0)*ex)/det
        const v=((z-z0)*dx-(x-x0)*dz)/det
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const y=ya+(yb-ya)*u+(yc-ya)*v
        if(y>heights[z*pitch+x])heights[z*pitch+x]=Math.min(.5,y)
      }
    }
    this.cursor=indices.length
  }
  at(x:number,z:number) {return this.heights[index(x,z)]??-.4}
  support(x:number,z:number) {
    const h=this.heights, q=index(x,z)
    return Math.max(h[q],h[q-2],h[q+2],h[q-2*pitch],h[q+2*pitch])
  }
  // Pick an exposed vertex from this ingredient instead of the centre of a
  // generic bounding box. This keeps the leader attached when the bowl turns.
  anchor(from:number,x:number,z:number):V {
    const {positions:p}=this.clay
    let score=-Infinity,best=from
    for(let i=from;i<p.length;i+=3){
      const dx=p[i]-x,dz=p[i+2]-z
      const value=p[i+1]-5.5*(dx*dx+dz*dz)+dz*.37
      if(value>score){score=value;best=i}
    }
    return [p[best],p[best+1],p[best+2]]
  }
  shade() {
    this.update()
    const {positions:p,normals,colors}=this.clay
    const heights=this.heights
    const rays=[1,-1,pitch,-pitch,2*pitch+2,2*pitch-2,2-2*pitch,-2-2*pitch,6,-6,6*pitch,-6*pitch]
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2]
      if(y>.54 || Math.abs(x)>1.018 || Math.abs(z)>1.018)continue
      const ny=normals[i+1]
      const q=index(x+normals[i]*.007,z+normals[i+2]*.007)
      let shadow=0
      for(let k=0;k<rays.length;k++){
        const d=heights[q+rays[k]]-y-.003
        if(d>0)shadow+=Math.min(1,d*(k<4?49:k<8?23:11))
      }
      const contact=bound((heights[q]-y-.002)*32,0,1)
      const key=bound((heights[q+7*pitch-4]-y-.058)*10,0,1)
      const s=(1-.048*shadow)*(1-.169*contact)*(1-.211*key)
      const warm=bound(.96+.084*ny,.87,1)
      colors[i]*=s
      colors[i+1]*=s*warm
      colors[i+2]*=s*(.8+warm*.2)*(.85+.15*s)
    }
  }
}
