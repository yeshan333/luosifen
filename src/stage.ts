import {
  BufferGeometry, Color, CubicBezierCurve3, DoubleSide, DirectionalLight, Float32BufferAttribute,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhongMaterial, PerspectiveCamera,
  PlaneGeometry, Raycaster, RingGeometry, Scene, SphereGeometry, TubeGeometry, Vector3,
  type Texture, type WebGPURenderer,
} from 'three/webgpu'
import { facets, type Facet } from './atlas.ts'
import { Clay, glazes, ink, porcelainBody, tau } from './ceramics.ts'
import { finishFor } from './turning.ts'
import { vesselFor, type Vessel } from './vessels.ts'
import { baseLift, servingScale } from './serveware.ts'
import { brothBowl, pair, scallionSoup } from './side.ts'
import { sameProjection, type Overview, type Overviews } from './overview.ts'
import { makeFood } from './food.ts'
import { animateFood } from './pickup.ts'
import { warmth } from './warmth.ts'
import type { ServingPose } from './serving.ts'
import { floorY, type CameraView, type Placed, type Table } from './space.ts'

function base(){
  const wood=new Clay(true)
  wood.lathe([[.001,-.808],[.937,-.808],[.976,-.8],[.991,-.784],[1.005,-.778],[1.025,-.766],
    [1.031,-.747],[1.026,-.726],[1.015,-.716],[.981,-.709],[.955,-.713],[.94,-.718],[.928,-.718],[.911,-.72],[.84,-.72],[.73,-.72],[.59,-.72],[.44,-.72],[.001,-.72]],
    (x,y,z,u)=>{
      const r=Math.hypot(x,z)
      if(y<-.761 && y>-.778 || r>.916&&r<.95)return ink('#db9c49')
      if(y<-.74)return ink('#502411')
      if(r<.7)return ink('#512412')
      return ink(['#8c4724','#7a3a1f','#964b28','#803b22'][Math.floor(47*u+Math.sin(r*7)+4)%4])
    },144)
  return wood.finish()
}

function penumbra(pressed=false) {
  const g=new RingGeometry(.0001,1,64,25), position=g.getAttribute('position')
  const c=new Color('#552e14'), a:number[]=[]
  for(let i=0;i<position.count;i++){
    const d=Math.hypot(position.getX(i),position.getY(i))
    // A shallow steel foot touches the table around a ring. Keep its contact
    // shadow dark through that ring and let it fade just outside the foot.
    const alpha=pressed?.74*Math.exp(-64*Math.max(0,d-.463)**2):
      .39*Math.exp(-6*d*d)+.22*Math.exp(-2.4*d*d)*(1-d)
    a.push(c.r,c.g,c.b,alpha)
  }
  g.setAttribute('color',new Float32BufferAttribute(a,4))
  g.rotateX(-Math.PI/2)
  return g
}

const hues:Record<Facet,string>={
  province:'#d06750',taste:'#de733a',method:'#739ab7',ingredient:'#69a084',base:'#d3a251',family:'#b16d35'
}
type Food=ReturnType<typeof makeFood>
type Dot={mesh:Mesh,path:CubicBezierCurve3,primary:boolean,rest:number,size:number}

export class Stage {
  private scene=new Scene()
  private camera=new PerspectiveCamera(35,1,.04,120)
  private art:Mesh
  private layout?:Table
  private inspection?:CameraView
  private overviews?:Overviews
  private overviewVessel?:Vessel
  private objects=new Group()
  private surfaces:ReturnType<typeof glazes>
  private vessels=new Map<number,BufferGeometry>()
  private coaster=base()
  private shade=penumbra()
  private footShade=penumbra(true)
  private brown=new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false})
  private cache=new Map<string,Food>()
  private lines:BufferGeometry[]=[]
  private dots:Dot[]=[]
  private beads=new SphereGeometry(1,12,9)
  private pen=new Map<string,MeshBasicMaterial|MeshPhongMaterial>()
  private trace?:{last:number,elapsed:number}
  private current?:Food
  private hero?:Group
  private bowl?:Mesh
  private meal?:Mesh
  private rig?:ReturnType<typeof animateFood>
  private effects?:ReturnType<typeof warmth>
  private shown?:Vessel
  private stock?:BufferGeometry

  constructor(paper:Texture,patterns:Texture=paper,frames?:Overviews) {
    this.overviews=frames
    this.surfaces=glazes(patterns)
    this.scene.background=new Color('#fffbf2')
    this.art=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({
      map:paper,toneMapped:false,transparent:true,opacity:.48,depthWrite:false
    }))
    this.art.renderOrder=-20
    this.camera.add(this.art)
    const key=new DirectionalLight('#ffefd7',1.69)
    key.position.set(-4,7,4)
    const rim=new DirectionalLight('#fff5df',1.16)
    rim.position.set(3.5,6,-7)
    const sky=new HemisphereLight('#fffcf3','#e9d7cc',1.34)
    const fill=new DirectionalLight('#dbeaff',.84)
    fill.position.set(4.5,1,2)
    this.scene.add(this.camera,key,rim,sky,fill,this.objects)
  }
  private color(name:string,lit=false){
    const id=name+lit
    if(!this.pen.has(id))this.pen.set(id,lit?
        new MeshPhongMaterial({color:name,shininess:75,specular:'#ffda94'}):
        new MeshBasicMaterial({color:name,side:DoubleSide}))
    return this.pen.get(id)!
  }
  private place(point:Placed) {
    const d=point.node.dish!
    const hero=point.node.kind==='focus'
    const id=Number(hero)+':'+d.name
    const food=this.cache.get(id)??makeFood(d,hero)
    this.cache.delete(id)
    this.cache.set(id,food)
    const holder=new Group()
    const design=vesselFor(d)
    const lift=baseLift(design), scale=servingScale(design)
    // The pressed Liuzhou basin sits directly on its small steel foot.
    const bare=design.profile==='liuzhou'
    const floor=lift+(hero&&!bare?-.806:floorY)
    const key=design.index*2+Number(hero)
    if(!this.vessels.has(key))this.vessels.set(key,porcelainBody(hero,design))
    const body=new Mesh(this.vessels.get(key),this.surfaces[finishFor(design)])
    const meal=new Mesh(food.geometry,hero?this.surfaces.food:this.surfaces.distant)
    holder.add(body,meal)
    const paired=design.shape==='pair'&&design.kind!=='art'
    const dx=paired?pair.mainX:0,dz=paired?pair.mainZ:0
    if(paired){
      holder.add(brothBowl(body,this.stock??=scallionSoup(),this.surfaces.food))
      const shadow=new Mesh(this.shade,this.brown)
      shadow.scale.setScalar(1.47*pair.size)
      shadow.position.set(pair.x,hero?-.81:floorY-.011,pair.z)
      shadow.renderOrder=-6
      holder.add(shadow)
      if(hero){
        const pad=new Mesh(this.coaster,this.surfaces.base)
        pad.position.set(pair.x,0,pair.z)
        pad.scale.set(.864*pair.size,1,.864*pair.size)
        holder.add(pad)
      }
    }
    if(hero){
      this.hero=holder
      this.bowl=body
      this.meal=meal
      this.shown=design
      this.current=scale===1?food:{...food,markers:food.markers.map(({name,point:[x,y,z]})=>({
        name,point:[(x+dx)*scale,y*scale,(z+dz)*scale]
      }))}
      if(!bare){
        const rest=new Mesh(this.coaster,this.surfaces.base)
        rest.position.y=lift
        rest.scale.set(.864,1,.864)
        holder.add(rest)
      }
      for(const radius of [1.052,1.085]){
        const g=new RingGeometry(radius,radius+(radius<1.07?.008:.003),140).rotateX(-Math.PI/2)
        const ring=new Mesh(g,this.color(radius<1.07?'#c47643':'#d9a975'))
        ring.position.y=floor+(bare?-.003:.005)
        holder.add(ring)
        this.lines.push(g)
      }
    }
    const s=new Mesh(this.shade,this.brown)
    s.scale.setScalar(hero?1.62:1.29)
    s.position.set(hero?.119:.162,floor-(hero?.005:.012),-.05)
    s.renderOrder=-7
    const contact=new Mesh(bare?this.footShade:this.shade,this.brown)
    if(!bare)contact.scale.setScalar(hero?1.33:.86)
    contact.position.y=floor
    contact.renderOrder=-6
    holder.add(s,contact)
    holder.position.set(point.x+dx*point.radius*scale,point.y,point.z+dz*point.radius*scale)
    holder.scale.setScalar(point.radius*scale)
    this.objects.add(holder)
  }
  private rest(){
    this.rig?.reset()
    this.rig=undefined
    this.effects?.dispose()
    this.effects=undefined
  }
  private build(table:Table) {
    this.rest()
    // Trying a different bowl in the detail lens does not replace the
    // last whole-bowl view. Keep it identified with its original vessel.
    if(table.inspect && this.layout?.inspect && this.layout.plan.focus.dish===table.plan.focus.dish)
      this.inspection=undefined
    else this.resetSurface()
    this.objects.clear()
    for(const line of this.lines)line.dispose()
    this.lines=[]
    this.dots=[]
    this.layout=table
    const {plan}=table
    for(const p of table.points.values())if(p.node.dish&&(!table.inspect||p.node===plan.focus))this.place(p)
    // Never evict an item drawn in the current 13-bowl layout.
    let heroes=0,small=0
    for(const [id,food] of [...this.cache].reverse()){
      if(id.startsWith('1:')? ++heroes>3 : ++small>32){
        food.geometry.dispose()
        this.cache.delete(id)
      }
    }
    if (table.inspect) return
    for(const {a,b,bend,key} of plan.links){
      const primary=a===plan.focus
      const from=table.at(a), to=table.at(b)
      const start=new Vector3(from.x,primary?-.666:from.y,from.z)
      const end=new Vector3(to.x,to.node.dish?to.y+floorY*to.radius+.05:to.y,to.z)
      const offset=new Vector3(end.z-start.z,0,start.x-end.x).multiplyScalar(-bend*.79)
      const point=(t:number)=>start.clone().lerp(end,t).addScaledVector(offset,Math.sin(t*Math.PI))
      const c=point(.365),d=point(.72)
      c.y+=primary?.042:.08
      d.y+=.066
      const curve=new CubicBezierCurve3(start,c,d,end)
      const radius=(primary?1.2:.99)/table.radius
      const line=new TubeGeometry(curve,34,radius,7,false)
      this.lines.push(line)
      this.objects.add(new Mesh(line,this.color(hues[key])))
      const dot=new Mesh(this.beads,this.color(facets[key].color,true))
      const size=radius*(primary?3.4:3.1),rest=primary?.758:.48
      dot.scale.setScalar(size)
      curve.getPoint(rest,dot.position)
      this.dots.push({mesh:dot,path:curve,primary,rest,size})
      this.objects.add(dot)
    }
  }
  get markers(){ return this.current?.markers??[] }
  get liquid(){return !!this.current?.broth}
  // Hit the nearest visible triangle, not the closest label on screen.
  // Use the current analytical eye, even when a cached overview was blitted
  // without moving the renderer camera. Unlabelled parts keep the record tap.
  pick(x:number,y:number){
    const view=this.inspection
    if(!view||!this.current||!this.meal||!this.bowl)return
    const {ca,sa,se,ce,focusX,focusY,focal,pos}=view
    const u=(x-focusX)/focal,v=(y-focusY)/focal
    const direction=new Vector3(ca*u+sa*(se*v-ce),-se-ce*v,-sa*u+ca*(se*v-ce)).normalize()
    const ray=new Raycaster(new Vector3(pos.x,pos.y,pos.z),direction)
    const hit=ray.intersectObjects([this.meal,this.bowl],false)[0]
    if(!hit?.face||hit.object!==this.meal)return
    const vertex=hit.face.a
    if(this.current.broth&&vertex<this.current.broth.end)return {kind:'broth'} as const
    const item=this.current.ingredients.find(r=>vertex>=r.first&&vertex<r.end)
    if(item)return {kind:'ingredient',name:item.name} as const
  }

  // Resizing or switching back from the flat scene replaces the canvas contents.
  resetSurface(){
    this.rest()
    this.inspection=undefined
    this.overviewVessel=undefined
    this.overviews?.clear()
  }

  render(renderer:Pick<WebGPURenderer,'render'>, table:Table, eye:CameraView, animate:boolean, whole?:Overview, pose?:ServingPose){
    const {camera,art}=this
    if(!table.inspect)pose=undefined
    if(table.inspect&&(pose||this.rig)){
      // A still and a live mesh may share a camera, never a framebuffer.
      this.inspection=undefined
      if(!pose)this.rest()
      else whole=undefined
    }
    const {pos,focusX,focusY,width,height,focal}=eye
    // Inspection renders one stationary model at the origin. A translation,
    // pin change or other HUD update can supply a new layout for the same shot.
    // Retain the existing meshes and only submit when the actual camera changes.
    if(table.inspect && this.layout?.inspect && this.layout.plan.focus.dish===table.plan.focus.dish &&
      this.shown===vesselFor(table.plan.focus.dish!)){
      this.layout=table
      const prev=this.inspection
      if(prev&&sameProjection(prev,eye))return false
    }else if(table.inspect&&table===this.layout){
      // A new vessel may be chosen without changing the projection.
      this.build(table)
    }
    if(table!==this.layout) {
      const reset=this.layout?.plan.focus.dish!==table.plan.focus.dish || table.inspect!==this.layout?.inspect
      this.build(table)
      if(!animate || !this.dots.length)this.trace=undefined
      else if(reset)this.trace={last:performance.now(),elapsed:0}
    }
    // Pose a crowded graph once, including after a surface reset. A rebuild
    // restores the cached mesh before the same dish is used in inspection.
    if(table.serving.drop&&!this.rig&&this.current?.pickup&&this.meal){
      const {yaw,drop}=table.serving
      this.meal.rotation.y=yaw
      this.rig=animateFood(this.current)
      this.rig.apply({offset:{x:0,y:-drop,z:0},time:0,sway:0,steam:0})
    }
    if(pose&&this.current&&this.hero){
      this.rig??=animateFood(this.current)
      const tip=this.rig.apply(pose)
      if(this.current.broth&&(pose.ripple||pose.steam||pose.drop||this.effects)){
        if(!this.effects){
          this.effects=warmth(this.current.broth.color,this.current.steam)
          this.hero.add(this.effects.group)
        }
        this.effects.update(pose,eye,tip)
      }
    }
    if(whole&&table.inspect&&this.overviews){
      if(this.overviewVessel!==this.shown){
        this.overviews.clear()
        this.overviewVessel=this.shown
      }else if(this.overviews.recall(whole,eye)){
        this.inspection=eye
        return false
      }
    }
    camera.position.set(pos.x,pos.y,pos.z)
    camera.lookAt(0,0,0)
    camera.fov=2*Math.atan(height/(2*focal))*180/Math.PI
    camera.setViewOffset(width,height,width*.5-focusX,height*.5-focusY,width,height)
    const k=99/focal
    art.scale.set(Math.max(width,height*1.17)*k,height*k,1)
    art.position.set((width*.5-focusX+Math.max(0,height*1.17-width)*.36)*k,(focusY-height*.5)*k,-99)
    if(this.trace) {
      // Pipeline compilation or a suspended window can take longer than the
      // whole trace. Keep both legs visible, even after a long first frame.
      const now=performance.now()
      this.trace.elapsed+=Math.min(1000/30,Math.max(0,now-this.trace.last))
      this.trace.last=now
      const ms=this.trace.elapsed
      for(const {mesh,path,primary,rest,size} of this.dots){
        const f=Math.min(1,Math.max(0,(ms-(primary?0:310))/690))
        path.getPoint(rest*f*f*(3-2*f),mesh.position)
        mesh.scale.setScalar(size*(1+.41*Math.sin(f*Math.PI)))
      }
      if(ms>=1000)this.trace=undefined
    }
    renderer.render(this.scene,camera)
    if(whole&&table.inspect)this.overviews?.save(whole,eye)
    this.inspection=table.inspect?eye:undefined
    return !!this.trace
  }
  dispose() {
    this.resetSurface()
    this.stock?.dispose()
    for(const item of [
      this.art.geometry,this.art.material as MeshBasicMaterial,...Object.values(this.surfaces), ...this.vessels.values(),
      this.shade,this.footShade,this.brown,this.coaster,...this.lines,this.beads,...this.pen.values()
    ]) item.dispose()
    for(const {geometry} of this.cache.values())geometry.dispose()
    this.cache.clear()
  }
}
