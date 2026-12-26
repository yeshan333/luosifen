import type { ServingPose } from './serving.ts'
import { overviews, type Overview } from './overview.ts'
import { Stage } from './stage.ts'
import type { CameraView, Table } from './space.ts'
import {
  BufferGeometry, CircleGeometry, Color, CubicBezierCurve3, DoubleSide, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, RingGeometry,
  Scene, SRGBColorSpace, Texture, TextureLoader, TubeGeometry, Vector2, Vector3, WebGPURenderer
} from 'three/webgpu'
import { vesselFor } from './vessels.ts'
import { previewIndex } from './previews.ts'
import { facets, type Facet } from './atlas.ts'
import { controls, project, type Layout, type Node, type Point, type View } from './layout.ts'

declare const __ATLAS_IMAGES__: Record<string, string>
export const native = typeof __ATLAS_IMAGES__ === 'undefined'
function asset(name: string) {
  return native ? 'assets/' + name + '.webp' : __ATLAS_IMAGES__[name]
}

const ratio = () => native ? Math.min(devicePixelRatio || 1, 2) : Math.min(Math.max(1.55,devicePixelRatio || 1), 2)
const inks = { family: '#b68869', province: '#cf7763', base: '#caa35b', taste: '#dd8956', method: '#81a1b9', ingredient: '#7da188' }
function shadow() {
  const g = new RingGeometry(0,.61,64,20)
  const pos = g.getAttribute('position'), rgba: number[] = []
  const pigment = new Color('#56351a')
  for (let i=0; i<pos.count; i++) {
    const d = Math.hypot(pos.getX(i),pos.getY(i)) / .61
    rgba.push(pigment.r,pigment.g,pigment.b, .23 * Math.pow(Math.max(0, Math.min(1, (1-d)*3.65)), 1.9))
  }
  g.setAttribute('color', new Float32BufferAttribute(rgba,4))
  return g
}
function crop(index: number) {
  const plane = new PlaneGeometry(1,1)
  const uv = plane.getAttribute('uv')
  const col = index % 3, row = Math.floor(index / 3) % 3
  for (let i=0; i<uv.count; i++) {
    uv.setXY(i, (col + .006 + .988 * uv.getX(i))/3, (2 - row + .006 + .988 * uv.getY(i))/3)
  }
  return plane
}

async function loadMap(name: string) {
  const map = await new TextureLoader().loadAsync(asset(name))
  map.colorSpace = SRGBColorSpace
  return map
}

// Camera coordinates are CSS pixels. The WebView controls and the native
// meshes share the analytical orthographic projection in layout.ts.
export class AtlasScene {
  private scene = new Scene()
  private stage?: Stage
  private spatial=false
  private camera = new OrthographicCamera(-1,1,1,-1,.5,8000)
  private renderer: WebGPURenderer
  private paper!: Mesh
  private ribbons = new Group()
  private plates: Array<{ mesh: Group, node: Node }> = []
  private sheets: MeshBasicMaterial[] = []
  private art = Array.from({length: 45}, (_,i) => crop(i))
  private shade = shadow()
  private shadeInk = new MeshBasicMaterial({ transparent:true, vertexColors:true, depthWrite:false })
  private ceramic = new LatheGeometry([[.27,-.1],[.36,-.07],[.433,-.035],[.45,0]].map(([x,y])=>new Vector2(x,y)), 64)
  private clay = new MeshBasicMaterial({ color:'#e7d9c6', side:DoubleSide })
  private pearl = new CircleGeometry(1,20)
  private ink = new Map<string, MeshBasicMaterial>()
  private arcs: BufferGeometry[] = []
  private beads: Array<{ mesh: Mesh, path: CubicBezierCurve3, primary: boolean, radius: number, rest: number }> = []
  private tracing = 0
  private traceStart?: number
  private activeLayout?: Layout
  private textures: Texture[] = []
  private failed = false
  private onFailure: (e: unknown) => void
  constructor(canvas: HTMLCanvasElement, onFailure: (e: unknown) => void) {
    this.renderer = new WebGPURenderer({ canvas, antialias: true, alpha:false })
    this.onFailure = onFailure
    this.scene.background = new Color('#fffcf5')
    this.camera.position.z = 3800
    this.ribbons.position.z = -1550
    this.scene.add(this.ribbons)
  }
  async start() {
    const [, paper, patterns, ...bowls] = await Promise.all([
      this.renderer.init(), loadMap('lijiang'), loadMap('vessels'), ...[1,2,3,4,5].map(i => loadMap('bowls-'+i))
    ])
    this.textures = [paper, patterns, ...bowls]
    this.sheets = bowls.map(map => new MeshBasicMaterial({
      map, transparent:true, depthWrite:false, alphaTest:.02, toneMapped:false
    }))
    this.paper = new Mesh(new PlaneGeometry(1,1), new MeshBasicMaterial({
      map:paper, transparent:true, opacity:.46, depthWrite:false, toneMapped:false
    }))
    this.paper.renderOrder = -10
    this.paper.position.z = -3100
    this.scene.add(this.paper)
    this.renderer.onDeviceLost = info => this.fail(info)
  }
  private fail(error: unknown) {
    if (this.failed) return
    this.failed = true
    this.onFailure(error)
  }
  private pen(key: Facet, bold: boolean, bead = false) {
    const id = [key,bold,bead].join()
    if (!this.ink.has(id)) {
      this.ink.set(id,new MeshBasicMaterial({
        color: bead ? facets[key].color : inks[key], transparent:true, opacity: bead ? .91 : bold ? .93 : .78, depthWrite:false
      }))
    }
    return this.ink.get(id)!
  }
  private build(plan: Layout) {
    if (!this.activeLayout || plan.width !== this.activeLayout.width || plan.height !== this.activeLayout.height || this.renderer.getPixelRatio() !== ratio()) {
      const { width:w, height:h } = plan
      this.renderer.setPixelRatio(ratio())
      this.renderer.setSize(w,h,false)
      Object.assign(this.camera,{ left:-w/2, right:w/2, top:h/2, bottom:-h/2 })
      this.camera.updateProjectionMatrix()
      this.paper.scale.set(Math.max(w,h * 1.17), h, 1)
      this.paper.position.x = Math.max(0,h * 1.17 - w) * .36
    }
    this.activeLayout = plan
    this.ribbons.clear()
    for (const g of this.arcs) g.dispose()
    this.arcs = []
    this.beads = []
    for (const p of this.plates) this.scene.remove(p.mesh)
    this.plates = []
    const vector = (p: Point) => new Vector3(p.x-plan.focus.x, plan.focus.y-p.y, p.z)
    for (const link of plan.links) {
      const [a,c,d,b] = controls(link).map(vector)
      const curve = new CubicBezierCurve3(a,c,d,b)
      const bold = link.a.kind === 'focus'
      const line = new TubeGeometry(curve,36,bold ? 1.07 : .79,6,false)
      this.arcs.push(line)
      const strand = new Mesh(line,this.pen(link.key,bold))
      strand.renderOrder = -6
      this.ribbons.add(strand)
      const dot = new Mesh(this.pearl,this.pen(link.key,bold,true))
      const radius = bold ? 3.3 : 2.7, rest = bold ? .671 : .408
      dot.scale.setScalar(radius)
      curve.getPoint(rest,dot.position)
      this.beads.push({mesh:dot,path:curve,primary:link.a===plan.focus,radius,rest})
      dot.renderOrder = -5
      this.ribbons.add(dot)
    }
    for (const node of plan.nodes) {
      // Mesh previews and documented servings already include their vessels.
      if (!node.dish || vesselFor(node.dish).dish || previewIndex(node.dish)!==undefined) continue
      const mesh = new Group()
      const shade = new Mesh(this.shade, this.shadeInk)
      shade.position.set(.008,-.049,-.19)
      shade.renderOrder = -2
      const bowl = new Mesh(this.ceramic, this.clay)
      bowl.rotation.x = Math.PI / 2
      bowl.position.z = -.015
      // The body is transparent-sorted between the paper and the illustrated rim.
      this.clay.transparent = true
      this.clay.depthWrite = false
      bowl.renderOrder = -1
      const art = new Mesh(this.art[node.dish.art], this.sheets[Math.floor(node.dish.art/9)])
      art.renderOrder = 1
      mesh.add(shade,bowl,art)
      this.scene.add(mesh)
      this.plates.push({ mesh, node })
    }
  }
  // Keep the same timeline across a resize, using the newly built curves.
  // Only a change of focus or disposal invalidates the previous callback.
  private positionBeads() {
    if (this.traceStart === undefined) return
    const elapsed = performance.now() - this.traceStart
    let moving = false
    for (const {mesh,path,primary,radius,rest} of this.beads) {
      const t=Math.max(0,Math.min(1,(elapsed-(primary ? 0 : 320))/620))
      const ease=t*t*(3-2*t)
      path.getPoint(rest*ease,mesh.position)
      mesh.scale.setScalar(radius*(1+.42*Math.sin(t*Math.PI)))
      if (t<1) moving=true
    }
    if (!moving) this.traceStart = undefined
  }
  private trace() {
    const ticket=++this.tracing
    this.traceStart = undefined
    if (!this.beads.length || (typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return
    this.traceStart = performance.now()
    const tick=()=>{
      if (ticket!==this.tracing || this.traceStart===undefined || this.failed) return
      try {
        this.positionBeads()
        this.renderer.render(this.scene,this.camera)
        if (this.traceStart!==undefined) requestAnimationFrame(tick)
      } catch (e) { this.fail(e) }
    }
    requestAnimationFrame(tick)
  }
  get markers() { return this.stage?.markers ?? [] }
  get liquid(){return !!this.stage?.liquid}
  pick(x:number,y:number){return this.stage?.pick(x,y)}
  draw(plan: Layout, view: View, table?:Table, eye?:CameraView, whole?:Overview, pose?:ServingPose) {
    if (this.failed) return
    try {
      if (table && eye) {
        if (!this.spatial || this.activeLayout?.width!==plan.width || this.activeLayout?.height!==plan.height || this.renderer.getPixelRatio()!==ratio()) {
          this.renderer.setPixelRatio(ratio())
          this.renderer.setSize(plan.width,plan.height,false)
          this.stage?.resetSurface()
        }
        this.spatial=true
        this.activeLayout=plan
        const stage=this.stage??=new Stage(this.textures[0],this.textures[1],
          native?undefined:overviews(this.renderer.getContext()))
        const animate=!(typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
        const ticket=++this.tracing
        const tick=()=>{
          if (ticket!==this.tracing || this.failed) return
          try{
            if(stage.render(this.renderer,table,eye,animate,whole,pose)) requestAnimationFrame(tick)
          }catch(e){this.fail(e)}
        }
        tick()
        return
      }
      if(this.spatial){
        this.stage?.resetSurface()
        this.spatial=false
        this.activeLayout=undefined
        this.traceStart=undefined
        ++this.tracing
      }
      const refocus=this.activeLayout?.focus.label!==plan.focus.label
      if (this.activeLayout !== plan) this.build(plan)
      const { width, height, focus } = plan
      this.ribbons.position.set(focus.x - width/2 + view.x, height/2 - focus.y - view.y,-1550)
      this.ribbons.rotation.set(-view.pitch,view.yaw,0,'XYZ')
      this.ribbons.scale.setScalar(view.zoom)
      for (const {mesh,node} of this.plates) {
        const p = project(node, focus, view)
        mesh.position.set(p.x-width/2, height/2-p.y, p.z)
        mesh.scale.setScalar(node.size * view.zoom)
        mesh.rotation.set(-view.pitch*.30,view.yaw*.30,0)
      }
      if (!refocus) this.positionBeads()
      this.renderer.render(this.scene,this.camera)
      if (refocus) this.trace()
    } catch (e) { this.fail(e) }
  }
  dispose() {
    ++this.tracing
    for (const o of [...this.arcs, ...this.art, this.shade, this.shadeInk, this.ceramic, this.clay,
      this.pearl, ...this.ink.values(), ...this.sheets, ...this.textures]) o.dispose()
    this.paper?.geometry.dispose()
    if (this.paper) (this.paper.material as MeshBasicMaterial).dispose()
    this.stage?.dispose()
    this.renderer.dispose()
  }
}
