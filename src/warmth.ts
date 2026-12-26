import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshPhongMaterial, SphereGeometry, Vector3
} from 'three/webgpu'
import { tau } from './ceramics.ts'
import type { ServingPose } from './serving.ts'
import type { CameraView } from './space.ts'

// Soft edges come from vertex alpha, so the effect works in WebGPU, GL and
// the native renderer with the same depth test as the food.
function gauze(count:number,rows:number,cols:number){
  const g=new BufferGeometry(),indices:number[]=[]
  const vertices=count*(rows+1)*(cols+1)
  const p=new Float32BufferAttribute(new Float32Array(vertices*3),3)
  const c=new Float32BufferAttribute(new Float32Array(vertices*4),4)
  g.setAttribute('position',p)
  g.setAttribute('color',c)
  for(let i=0;i<count;i++)for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
    const a=(i*(rows+1)+r)*(cols+1)+j,b=a+cols+1
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  g.setIndex(indices)
  const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:DoubleSide,toneMapped:false}))
  mesh.material.forceSinglePass=true
  mesh.frustumCulled=false
  mesh.renderOrder=3
  return {mesh,p,c}
}

function mist(){
  const ribbons=7,rows=30,cols=10
  const {mesh,p,c}=gauze(ribbons,rows,cols)
  const bell=Array.from({length:cols+1},(_,i)=>(1-(i*2/cols-1)**2)**3)
  function update({time,steam}:ServingPose,{ca,sa,ce}:CameraView){
    mesh.visible=steam>.002&&ce>.08
    if(!mesh.visible)return
    let k=0
    for(let i=0;i<ribbons;i++){
      const phase=i*2.39,dx=.54*Math.sin(phase),dz=.48*Math.cos(phase)
      for(let r=0;r<=rows;r++){
        const u=r/rows, drift=phase+6*u-time*3.8
        const y=.101+u*(.85+.26*Math.cos(phase*2))
        const f=drift+1.33*Math.sin(1.42*drift-phase)
        const width=(.078+.122*u)*(1+.35*Math.cos(f))
        const x=dx+(.027+.072*u)*Math.sin(f)-.118*u*u
        const z=dz+(.03+.049*u)*Math.sin(drift+.5)
        const a=steam*.174*ce*Math.sin(Math.PI*u**.63)**1.6*(.72+.28*Math.sin(2*drift))
        for(let j=0;j<=cols;j++,k++){
          const w=(2*j/cols-1)*width
          p.setXYZ(k,x+ca*w,y,z-sa*w)
          c.setXYZW(k,1,.973,.919,a*bell[j])
        }
      }
    }
    p.needsUpdate=c.needsUpdate=true
  }
  return {mesh,update}
}

function highlights(){
  const count=2,rows=128
  const {mesh,p,c}=gauze(count,rows,2)
  function update({ripple}:ServingPose){
    mesh.visible=!!ripple&&ripple.age<1.12
    if(!mesh.visible||!ripple)return
    const {age}=ripple
    let k=0
    for(let i=0;i<count;i++){
      const radius=1.48*age-i*.147
      const strength=Math.min(1,Math.max(0,radius)*14)*Math.max(0,1-age/1.12)
      for(let r=0;r<=rows;r++){
        const a=r*tau/rows,cos=Math.cos(a),sin=Math.sin(a)
        const f=.5+.34*Math.cos(a*3+age)+.16*Math.sin(a*11)
        const alpha=strength*f*(i?.58:.89)
        for(let j=0;j<=2;j++,k++){
          const d=radius+(j-1)*(.012+.015*f)
          const x=ripple.x+cos*d,z=ripple.z+sin*d
          const edge=Math.max(0,Math.min(1,(.934-Math.hypot(x,z))*20))
          p.setXYZ(k,x,.034+strength*(i?.009:.019),z)
          c.setXYZW(k,1,.865,.52,j===1?alpha*edge:0)
        }
      }
    }
    p.needsUpdate=c.needsUpdate=true
  }
  return {mesh,update}
}

export function warmth(color:string,hot:boolean){
  const group=new Group()
  const vapor=hot?mist():undefined
  const glints=highlights()
  let release:Vector3|undefined
  const drop=new Mesh(new SphereGeometry(.019,14,12),new MeshPhongMaterial({
    color,specular:'#fff8de',shininess:36
  }))
  const positions=drop.geometry.getAttribute('position')
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i),s=1-Math.max(0,y/.019)*.61
    positions.setXYZ(i,positions.getX(i)*s,y*(y>0?2.36:1),positions.getZ(i)*s)
  }
  drop.geometry.computeVertexNormals()
  if(vapor)group.add(vapor.mesh)
  group.add(glints.mesh,drop)
  return {
    group,
    update(pose:ServingPose,view:CameraView,tip?:Vector3){
      vapor?.update(pose,view)
      glints.update(pose)
      drop.visible=!!pose.drop&&!!tip
      if(pose.drop&&tip){
        const {x,z,fall}=pose.drop
        if(fall<=0||!release)release=tip.clone()
        const u=Math.max(0,fall),s=Math.min(1,1.03+fall*1.5)
        drop.position.set(release.x+(x-release.x)*u,release.y-(release.y-.03)*u*u,release.z+(z-release.z)*u)
        drop.scale.set(s,s*(.74+.54*u),s)
      }else release=undefined
    },
    dispose(){
      group.removeFromParent()
      for(const item of [vapor?.mesh,glints.mesh,drop])if(item){
        item.geometry.dispose()
        item.material.dispose()
      }
    }
  }
}
