import { BufferAttribute, Quaternion, Vector3 } from 'three/webgpu'
import type { makeFood } from './food.ts'
import type { Thread } from './strands.ts'
import type { ServingPose } from './serving.ts'
import { bound } from './layout.ts'

type Food=ReturnType<typeof makeFood>

// Snapshot just the two disjoint, movable regions, in vertex units. Never
// integrate back into last frame's positions: a long drag must not slowly
// lengthen the noodles, and the overview cache requires an exact reset.
function patch(g:Food['geometry'],first:number,end:number){
  const position=g.getAttribute('position') as BufferAttribute
  const normal=g.getAttribute('normal') as BufferAttribute
  const p=position.array.slice(3*first,3*end),n=normal.array.slice(3*first,3*end)
  function upload(){
    for(const a of [position,normal]){
      a.addUpdateRange(3*first,3*(end-first))
      a.needsUpdate=true
    }
  }
  function reset(){
    position.array.set(p,first*3)
    normal.array.set(n,first*3)
    upload()
  }
  return {p,n,position,normal,upload,reset,first}
}
type Patch=ReturnType<typeof patch>

function bindThread(thread:Thread,index:number) {
  const {path,back,front}=thread
  const top=path[9*5].y
  const weights=path.map((p,i)=>{
    if(i<=back||i>=front)return 0
    // The loop over the wood stays attached at both saddles. The loose
    // middle below the grip can swing, but cannot slide through the wood.
    if(i>=5*5&&i<=front-4*5)return 1
    const base=path[i<5*5?back:front].y
    return bound((p.y-base)/(top-.112-base),0,1)
  })
  const displaced=path.map(p=>p.clone())
  const phase=Math.sin(index*1.75+.3)
  const original=new Vector3(),bent=new Vector3(),tmp=new Vector3()
  const rotate=new Quaternion()
  return function update(mesh:Patch,{offset,sway}:ServingPose){
    const {x,y,z}=offset
    const {p,n,position,normal}=mesh
    const slack=Math.max(0,-y)*.39
    const taut=Math.max(0,y)*.155
    for(let i=back+1;i<front;i++){
      const a=path[i],f=weights[i]
      const swing=Math.sin(Math.PI*f)
      const fold=swing*(i<5*5?-1:1)
      const loop=i>13*5&&i<19*5&&front>100?Math.sin((i/5-13)*Math.PI/6):0
      // A little slack pools towards the bowl on the way down, while
      // lifting straightens the two sides of the suspended length.
      displaced[i].set(a.x+x*f+sway*(swing+.62*loop)+phase*slack*fold*.56,
        a.y+y*f-.08*slack*swing,
        a.z+z*f+(slack*(.82+.18*phase)-taut+.31*phase*sway)*fold+loop*.24*sway)
    }
    let ring=0
    function transform(vertex:number){
      const k=(vertex-mesh.first)*3
      tmp.fromArray(p,k).sub(path[ring]).applyQuaternion(rotate).add(displaced[ring])
      position.setXYZ(vertex,tmp.x,tmp.y,tmp.z)
      tmp.fromArray(n,k).applyQuaternion(rotate)
      normal.setXYZ(vertex,tmp.x,tmp.y,tmp.z)
    }
    for(ring=back+1;ring<front;ring++){
      // Rotate the entire cross-section with its local tangent. This keeps
      // broad ribbons flat and narrow glass noodles round, even from below.
      original.subVectors(path[ring+1],path[ring-1]).normalize()
      bent.subVectors(displaced[ring+1],displaced[ring-1]).normalize()
      rotate.setFromUnitVectors(original,bent)
      for(let row=0;row<thread.rows;row++)transform(thread.first+row*path.length+ring)
      for(const drop of thread.drops)if(drop.ring===ring)
        for(let v=drop.first;v<drop.end;v++)transform(v)
    }
  }
}

function wave(mesh:Patch,surface:number,ripple:NonNullable<ServingPose['ripple']>){
  const {position,normal,p,n}=mesh
  const {age}=ripple,fade=Math.min(1,age*24)*Math.max(0,1-age/1.24)**1.25
  for(let k=0,i=0;k<p.length;k+=3,i++){
    const dx=p[k]-ripple.x,dz=p[k+2]-ripple.z
    const r=Math.sqrt(dx*dx+dz*dz)
    const delta=r-1.48*age
    // A damped wave packet and its radial derivative. The normal makes
    // moving glints follow the crest instead of an opaque ring on the HUD.
    const envelope=.023*fade*Math.exp(-29*delta*delta)/(1+r*1.8)
    const crest=Math.cos(delta*41)
    position.setY(i,p[k+1]+envelope*crest)
    if(i>=surface)continue // floating beads retain their own round normals
    const slope=envelope*(41*Math.sin(delta*41)+crest*(58*delta+1.8/(1+1.8*r)))/Math.max(.002,r)
    const x=n[k]+dx*slope,z=n[k+2]+dz*slope
    const inv=1/Math.sqrt(x*x+n[k+1]**2+z*z)
    normal.setXYZ(i,x*inv,n[k+1]*inv,z*inv)
  }
  mesh.upload()
}

export function animateFood(food:Food){
  const {geometry,pickup,broth}=food
  const threads=pickup?.threads.map(bindThread)
  let grip:Patch|undefined,stock:Patch|undefined
  let rippling=false
  const tip=new Vector3()
  return {
    apply(pose:ServingPose){
      if(pickup&&threads){
        const {x,y,z}=pose.offset
        if(x||y||z||pose.sway||grip){
          grip??=patch(geometry,pickup.first,pickup.end)
          const {p,position}=grip
          for(let i=pickup.first,k=0;i<pickup.gripEnd;i++,k+=3)
            position.setXYZ(i,p[k]+x,p[k+1]+y,p[k+2]+z)
          for(const update of threads)update(grip,pose)
          grip.upload()
        }
      }
      if(broth&&pose.ripple&&pose.ripple.age<1.24){
        stock??=patch(geometry,0,broth.end)
        wave(stock,broth.surface,pose.ripple)
        rippling=true
      }else if(rippling){
        stock!.reset()
        rippling=false
      }
      if(pose.drop&&pickup&&grip){
        const tube=pickup.threads[Math.floor(pickup.threads.length*.56)]
        // Find the near surface of the hanging strand in this very frame.
        // Let the droplet grow on it, then release it from the last contact.
        const vertex=tube.first+74
        let near=vertex
        for(let j=1;j<tube.rows;j++){
          const v=vertex+j*tube.path.length
          if(grip.position.getZ(v)>grip.position.getZ(near))near=v
        }
        return tip.fromBufferAttribute(grip.position,near)
      }
    },
    reset(){
      grip?.reset()
      if(rippling)stock?.reset()
    }
  }
}
