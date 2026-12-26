import { english, t, term } from './i18n.ts'
import { AtlasScene, native } from './scene.ts'
import { bound, country, englishPlane, layout, newView, project, type Layout, type View, type Point } from './layout.ts'
import { closeUp, stops, stopName, interpolate, type Lens } from './lens.ts'
import { magnifier, nodeMarkup, regionList, wires } from './content.ts'
import { arrange, eye, highAngle, incline, lowAngle, targets, type CameraView, type Mode, type Table } from './space.ts'
import { icon } from './icons.ts'
import { picking, ServingMotion, type ServingPose } from './serving.ts'
import { vesselFor } from './vessels.ts'
import { dishIntent } from './share.ts'
import type { Dish } from './atlas.ts'

type Contact = { x:number, y:number }
const $ = (id: string) => document.getElementById(id)!
export class Viewport {
  plan!: Layout
  private plane!:Layout
  view = newView()
  scene?: AtlasScene
  mode:Mode='graph'
  private table?:Table
  private spinning=false
  private animation=0
  private pins=true
  private lens?:Lens
  private motion?:{from:View,start:Point,time:number}
  private pinData?:unknown
  private pinNodes:{node:HTMLElement,line:HTMLElement,width:number,height:number}[]=[]
  private pinBounds?: {top:number,left:number,controlsBottom:number,widest:number}
  private paused=false
  private ticking = false
  private contacts = new Map<number, Contact>()
  private buttons: HTMLElement[] = []
  private started: Contact | null = null
  private suppress = false
  private failed = false
  private serving?:ServingMotion
  private pose?:ServingPose
  private hand?:ReturnType<typeof picking>
  private grip?:ReturnType<typeof picking>
  private liftButton?:HTMLElement|null
  private motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined
  private map = $('map')
  private lines = $('paper-lines')
  private points = $('points')

  constructor() {
    const surface = this.map
    this.motionPreference?.addEventListener?.('change',()=>{
      // matches can already reflect the new preference when an input
      // arrives just before its change event. Keep that new gesture.
      if(this.serving&&this.serving.reduced!==this.reduced)this.cancelServing()
      if(this.reduced)this.liftButton?.setAttribute('aria-pressed',String(!!this.serving?.holding))
      else this.liftButton?.removeAttribute('aria-pressed')
    })
    if(!native) {
      const choice=new URLSearchParams(location.search).get('view')
      if(choice==='flat'||choice==='2d')this.mode='flat'
      if(choice==='inspect'||choice==='vessel'||choice==='food'||choice==='bowls')this.mode='inspect'
      document.addEventListener('visibilitychange',()=>{if(document.hidden){this.spin(false);this.cancelServing()}})
    }else{
      // ThreeRT sends resize when WebView measurements replace provisional
      // boxes, even if the window dimensions didn't change. Keep the nodes.
      window.addEventListener('resize',()=>{
        if(!this.pinBounds)return
        this.pinBounds=undefined
        if(this.table?.inspect&&this.pins&&!this.lens)this.invalidate()
      })
    }
    surface.addEventListener('wheel', e => {
      if (this.plan.focus.kind==='nation') return
      if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault()
        this.zoom(Math.exp(-e.deltaY * (e.deltaMode===1 ? .042 : .0018)),e.clientX,e.clientY)
      }
    },{passive:false})
    surface.addEventListener('pointerdown', e => {
      if (e.button !== 0 || this.plan.focus.kind==='nation') return
      this.spin(false)
      this.motion=undefined
      if (!this.contacts.size) {
        this.suppress = false
        this.started = {x:e.clientX,y:e.clientY}
        if(this.hand&&!e.shiftKey&&!(e.target as Element)?.closest?.('.pin')){
          if(this.liftButton&&this.hand.hit(e.clientX,e.clientY,e.pointerType==='touch')){
            this.grip=this.hand
          }
        }
      }else{
        this.suppress=true
        this.cancelServing()
      }
      this.contacts.set(e.pointerId, {x:e.clientX,y:e.clientY})
    })
    window.addEventListener('pointermove',e => {
      const pt = this.contacts.get(e.pointerId)
      if (!pt || !this.started) {
        if(!this.contacts.size&&e.pointerType!=='touch'){
          const hot=!!(this.liftButton&&this.hand&&this.map.contains(e.target as Node)&&
            !e.shiftKey&&this.hand.hit(e.clientX,e.clientY,false))
          this.map.classList.toggle('can-lift',hot)
        }
        return
      }
      const many = this.contacts.size >= 2
      if (!this.suppress && !many && Math.hypot(this.started.x - e.clientX,this.started.y - e.clientY)<5) return
      if (!this.suppress) {
        this.suppress = true
        surface.classList.add('dragging')
        try { surface.setPointerCapture(e.pointerId) } catch {}
      }
      const dx = e.clientX-pt.x,dy=e.clientY-pt.y
      if (many) {
        const other = Array.from(this.contacts.values()).find(p=>p!==pt)!
        const dist = Math.hypot(other.x-pt.x,other.y-pt.y)
        const next = Math.hypot(other.x-e.clientX,other.y-e.clientY)
        if (dist>5 && next>5) this.zoom(next/dist,(pt.x+other.x)*.5,(pt.y+other.y)*.5)
        this.view.x += dx*.5
        this.view.y += dy*.5
      } else if (this.grip) {
        if(!this.serving?.dragging)this.serving=new ServingMotion('drag',performance.now(),this.reduced,
          !!this.scene?.liquid,this.pose?.offset)
        this.serving.drag(this.grip.drag(e.clientX-this.started.x,e.clientY-this.started.y))
      } else if (this.table && !e.shiftKey) {
        this.orbit(dx,dy)
      } else if (!this.table && e.shiftKey && this.scene) {
        this.view.yaw = bound(this.view.yaw + dx*.0045,-.92,.92)
        this.view.pitch = bound(this.view.pitch + dy*.0045,-.88,.88)
      } else {
        this.view.x += dx
        this.view.y += dy
      }
      pt.x=e.clientX
      pt.y=e.clientY
      this.invalidate()
    })
    const release = (e: PointerEvent) => {
      if(!this.contacts.delete(e.pointerId)||this.contacts.size)return
      if(e.type==='pointercancel')this.cancelServing()
      else if(this.grip){
        if(this.serving?.dragging){
          this.serving.release(performance.now())
          this.invalidate()
        }else if(!this.suppress)this.lift()
        this.suppress=true
      }
      this.grip=undefined
      this.started = null
      surface.classList.remove('dragging')
    }
    window.addEventListener('pointerup',release)
    window.addEventListener('pointercancel',release)
    window.addEventListener('blur',()=>{
      this.cancelServing()
      this.started = null
      this.contacts.clear()
      this.map.classList.remove('dragging')
    })
    surface.addEventListener('click', e => {
      if(!e.detail)return
      if(!this.suppress&&this.hand&&this.scene&&!e.shiftKey&&!(e.target as Element)?.closest?.('.pin')){
        const hit=this.scene.pick(e.clientX,e.clientY)
        if(hit?.kind==='broth'&&!this.reduced){
          const spot=this.hand.broth(e.clientX,e.clientY)
          if(spot){
            this.serving=new ServingMotion('tap',performance.now(),false,true,undefined,spot)
            this.suppress=true
            this.invalidate()
          }
        }else if(hit?.kind==='ingredient'){
          const index=stops(this.plan.focus.dish!,this.scene.markers).findIndex(p=>p.name===hit.name)
          if(index>=0){
            this.inspect('food',0,index)
            this.suppress=true
          }
        }
      }
      if (!this.suppress) return
      this.suppress = false
      e.stopPropagation()
      e.preventDefault()
    },true)
  }
  private get reduced(){return !!this.motionPreference?.matches}
  private cancelServing(){
    this.grip=undefined
    this.map.classList.remove('can-lift')
    if(!this.serving&&!this.pose)return
    this.hand=undefined
    this.serving=undefined
    this.invalidate()
  }
  lift(){
    if(!this.liftButton||this.lens||!this.table?.inspect||this.paused)return
    this.spin(false)
    this.motion=undefined
    if(this.serving?.action==='lift'){
      if(this.serving.holding||!this.pose)this.cancelServing()
      else{
        this.serving.release(performance.now(),this.pose.offset)
        this.invalidate()
      }
      return
    }
    this.serving=new ServingMotion('lift',performance.now(),this.reduced,!!this.scene?.liquid)
    this.invalidate()
  }
  private animateServing(){
    const active=this.serving
    this.pose=active?.sample(performance.now())
    if(!this.pose)this.serving=undefined
    else if(active?.running)this.invalidate()
    const state=this.serving?.action??'idle'
    if(document.documentElement.dataset.serving===state)return
    document.documentElement.dataset.serving=state
    if(this.liftButton){
      const up=state==='lift'
      const hint=t(up?'放下粉条（L）':'挑起粉条，也可以直接上下拖动筷子（L）')
      if(this.reduced)this.liftButton.setAttribute('aria-pressed',String(up))
      else this.liftButton.removeAttribute('aria-pressed')
      this.liftButton.title=hint
      this.liftButton.setAttribute('aria-label',hint)
      this.liftButton.querySelector('span')!.textContent=t(up?'放下':'挑粉')
    }
  }
  async boot() {
    if (!native && window.location.search.includes('render=basic')) {
      document.documentElement.dataset.renderer = 'basic'
      return
    }
    try {
      const scene = new AtlasScene($('world') as HTMLCanvasElement, err => this.fallback(err))
      await scene.start()
      if (this.failed) return
      this.scene = scene
      this.prepare()
      this.paint()
      if (this.failed) return
      document.documentElement.classList.add('gpu')
      document.documentElement.dataset.renderer = native ? 'threert' : 'three'
    } catch (err) { this.fallback(err) }
  }
  private fallback(err: unknown) {
    console.warn('图谱使用兼容显示', err)
    this.failed = true
    this.spin(false)
    this.scene = undefined
    this.lens=this.motion=undefined
    this.prepare()
    document.documentElement.classList.remove('gpu')
    document.documentElement.dataset.renderer = 'basic'
    this.lines.innerHTML = wires(this.plane)
    this.reset()
  }

  set(panel: boolean, root: Dish, pool: Dish[], preserve = false, regions = false) {
    this.sleep(false)
    if(!preserve || regions || this.plan?.focus.dish!==root){
      this.lens=this.motion=undefined
      this.spin(false)
    }
    this.plan = regions ? country(innerWidth,innerHeight) : layout(innerWidth, innerHeight, panel, root, pool)
    this.plane=english()?englishPlane(this.plan):this.plan
    const isList = regions && this.plan.nodes.length===1
    $('region-list').hidden = !isList
    if (isList) $('region-list').innerHTML = regionList()
    this.points.hidden=isList
    if (!preserve) this.view = newView()
    this.points.innerHTML = this.plane.nodes.map(nodeMarkup).join('')
    this.buttons = this.plan.nodes.map(n=>$('node-'+n.id))
    this.prepare()
    if (!this.scene) this.lines.innerHTML = wires(this.plane)
    this.paint()
  }
  sleep(yes:boolean) {
    this.paused=yes
    if(yes){this.spin(false);this.motion=undefined;this.cancelServing()}
  }
  setMode(mode: Mode) {
    if(!this.scene)return
    if(this.mode===mode){
      if(this.lens)this.overview()
      return
    }
    this.lens=this.motion=undefined
    this.spin(false)
    this.mode=mode
    this.view=newView()
    this.prepare()
    this.paint()
  }
  private prepare() {
    this.cancelServing()
    const current=this.scene && this.plan.focus.kind==='focus'
    this.table=current && this.mode!=='flat' ? arrange(this.plan,this.mode==='inspect') : undefined
    document.documentElement.dataset.view=current?this.mode:'flat'
    $('modes').hidden=!current
    for (const mode of ['graph','inspect','flat']) {
      const item=document.querySelector<HTMLElement>(`#modes [data-v="${mode}"]`)!
      item.setAttribute('aria-pressed',String(this.mode===mode))
    }
    this.pinData=undefined
    $('lens').hidden=!this.table?.inspect
    if(this.table?.inspect)$('lens').innerHTML=magnifier(this.plan.focus.dish!)
    this.liftButton=this.table?.inspect?$('lens').querySelector<HTMLElement>('[data-act=lift]'):undefined
    if(this.liftButton){
      this.liftButton.setAttribute('aria-label',this.liftButton.title)
      if(this.reduced)this.liftButton.setAttribute('aria-pressed','false')
    }
    this.syncLens()
    $('ingredients3d').innerHTML=''
    this.spinState()
    document.querySelector<HTMLElement>('[data-act="pins"]')!.setAttribute('aria-pressed',String(this.pins))
    for(const button of this.buttons){
      button.hidden=false
      button.classList.remove('no-name')
      button.style.zIndex=''
    }
  }
  get inDetail(){return !!this.lens}
  get shareView(){return this.lens?.kind??this.mode}
  markIngredient(){
    const name=this.lens?.kind==='food'&&this.lens.index>0?
      stops(this.plan.focus.dish!,this.scene!.markers)[this.lens.index].name:undefined
    for(const chip of document.querySelectorAll<HTMLElement>('#detail .chips button')){
      chip.classList.toggle('in-focus',!!name&&chip.dataset.v==='ingredient:'+name)
    }
  }
  private syncLens(){
    this.markIngredient()
    $('detail-aim').hidden=true
    document.documentElement.dataset.lens=this.lens?.kind??'whole'
    const share=document.querySelector<HTMLAnchorElement>('#detail a.share-x')
    if(share && this.plan.focus.dish)share.href=dishIntent(this.plan.focus.dish,this.shareView)
    $('ingredients3d').hidden=!this.table?.inspect || !this.pins || !!this.lens
    if(!this.table?.inspect)return
    $('lens').style.top=this.plan.box.top+'px'
    const d=this.plan.focus.dish!
    const label=document.querySelector<HTMLElement>('#lens [data-act="macro"] span')!
    label.textContent=t(this.lens?'看粉':'细看粉身')
    label.parentElement!.setAttribute('aria-label',label.textContent)
    label.parentElement!.title=label.textContent
    if(this.lens?.kind!=='food')return
    const steps=stops(d,this.scene!.markers),i=this.lens.index
    $('stop-title').title=$('stop-title').textContent=stopName(d,steps[i].name)
    $('stop-count').textContent=(i+1)+' / '+steps.length
    $('lens').classList.toggle('single',steps.length===1)
  }
  private frame(){
    const aim=this.lens?.aim??{x:0,y:0,z:0}
    if(this.motion){
      const f=(performance.now()-this.motion.time)/390
      if(f<1)return interpolate(this.motion.from,this.view,this.motion.start,aim,f)
      this.motion=undefined
    }
    return {view:this.view,aim}
  }
  private fly(lens:Lens|undefined,view:View){
    this.cancelServing()
    this.spin(false)
    const start=this.frame()
    const ease=typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
    this.motion=ease?{from:start.view,start:start.aim,time:performance.now()}:undefined
    this.lens=lens
    this.view=view
    this.syncLens()
    this.invalidate()
  }
  inspect(kind:Lens['kind'],step=0,initial=0){
    if(!this.scene || !this.plan.focus.dish)return
    if(this.mode!=='inspect')this.setMode('inspect')
    if(!this.table?.inspect)return
    const d=this.plan.focus.dish
    const points=stops(d,this.scene.markers)
    if(!points.length)return
    const i=step&&this.lens?.kind==='food'?this.lens.index+step:initial
    const index=(i+points.length)%points.length
    const {aim,view}=closeUp(this.table,d,kind==='food'?points[index]:undefined)
    this.fly({kind,index,aim,saved:this.lens?.saved??{...this.view}},view)
    if(!step){
      const target=kind==='vessel'?'[data-act="design"]':points.length>1?'[data-v="1"]':'[data-act="overview"]'
      document.querySelector<HTMLElement>('#lens '+target)?.focus?.({preventScroll:true})
    }
  }
  overview(){
    if(!this.lens)return
    this.fly(undefined,this.lens.saved)
    document.querySelector<HTMLElement>('#lens [data-act="macro"]')?.focus?.({preventScroll:true})
  }
  reset() {
    this.cancelServing()
    this.spin(false)
    this.motion=this.lens=undefined
    this.view=newView()
    this.syncLens()
    this.invalidate()
  }
  orbit(dx:number,dy:number) {
    this.motion=undefined
    if(!this.table)return
    const step= Math.min(.013,4.3/Math.max(this.plan.w,490))
    this.view.yaw=(this.view.yaw-dx*step)%(2*Math.PI)
    this.view.pitch=bound(this.view.pitch+dy*step,lowAngle-incline,highAngle-incline)
    this.invalidate()
  }
  private spinState() {
    const btn=document.querySelector<HTMLButtonElement>('[data-act="spin"]')!
    btn.innerHTML=icon(this.spinning?'pause':'orbit',20)
    btn.title=t(this.spinning?'暂停环绕':'自动环绕')
    btn.setAttribute('aria-label',btn.title)
    btn.setAttribute('aria-pressed',String(this.spinning))
  }
  spin(on=!this.spinning) {
    if(on===this.spinning || (on&&!this.table))return
    if(on){this.motion=undefined;this.cancelServing()}
    this.spinning=on
    this.spinState()
    const request=++this.animation
    if(!on)return
    let last=performance.now()
    const step=()=>{
      if(request!==this.animation || this.paused)return
      const now=performance.now()
      this.view.yaw=(this.view.yaw+.00031*Math.min(80,now-last))%(2*Math.PI)
      last=now
      this.paint()
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  togglePins() {
    if(this.lens){this.overview();this.pins=true}
    else this.pins=!this.pins
    $('ingredients3d').hidden=!this.pins
    document.querySelector<HTMLElement>('[data-act="pins"]')!.setAttribute('aria-pressed',String(this.pins))
    this.invalidate()
  }
  zoom(factor: number, x = (this.table?.center??this.plan.focus).x, y = (this.table?.center??this.plan.focus).y) {
    this.motion=undefined
    const v = this.view
    const next = bound(v.zoom * factor, .58, this.table?3.6:2.6)
    const ratio = next / v.zoom
    const cx=x-(this.table?.center??this.plan.focus).x, cy=y-(this.table?.center??this.plan.focus).y
    v.x = cx - (cx-v.x)*ratio
    v.y = cy - (cy-v.y)*ratio
    v.zoom = next
    this.invalidate()
  }
  private invalidate() {
    if (this.ticking) return
    this.ticking = true
    requestAnimationFrame(()=>{ this.ticking=false; this.paint() })
  }
  private annotate(eye:CameraView){
    if(!this.scene||!this.table?.inspect||!this.pins||this.lens)return
    const tags=this.scene.markers
    if(tags!==this.pinData) {
      this.pinData=tags
      $('ingredients3d').innerHTML=tags.map(({name},i)=>
        `<button class="pin" id="pin-${i}" data-act="relation" data-v="${name===this.plan.focus.dish?.base?'base':'ingredient'}:${name}"><i></i><span>${this.plan.focus.dish?.name==='柳州螺蛳粉' && name==='螺蛳' ? t('螺汤') : term(name)}</span></button>`).join('')
      this.pinBounds=undefined
      this.pinNodes=tags.map((_,i)=>{
        const node=$('pin-'+i)
        return {node,line:node.querySelector<HTMLElement>('i')!,width:0,height:0}
      })
    }
    const {box,w,h}=this.plan
    // Measure once per dish/layout. The frame reserves both toolbars even
    // before the first native measurement. Orbiting only changes the order.
    if(!this.pinBounds){
      for(const p of this.pinNodes){
        const {width,height}=p.node.getBoundingClientRect()
        if(width&&height){p.width=width;p.height=height}
      }
      const controls=$('lens').firstElementChild!
      const macro=controls.querySelector('[data-act=macro]')!.getBoundingClientRect()
      const vessel=controls.querySelector('[data-act=vessel]')!.getBoundingClientRect()
      const side=macro.height>0&&vessel.top>=macro.bottom
      const rect=controls.getBoundingClientRect()
      this.pinBounds={
        top:side?box.top:Math.max(box.top,rect.bottom+6),
        left:side?rect.right+6:6,
        controlsBottom:rect.bottom+6,
        widest:Math.max(0,...this.pinNodes.map(p=>p.width))
      }
    }
    const narrow=w<625
    const start=box.top+(this.plan.height-box.top-box.bottom-h)*.5

    const entries=tags.map(({point:[x,y,z]},i)=>({...this.pinNodes[i],...eye.project({x,y,z})}))
    // Balance the two columns without crossing neighbouring leaders.
    entries.sort((a,b)=>a.x-b.x)
    const mid=Math.ceil(entries.length/2)
    const {radius}=this.table
    const {top,left,controlsBottom,widest}=this.pinBounds
    const bottom=this.plan.height-box.bottom
    // Keep two distinct columns even when the bowl is panned to the edge.
    const split=bound(eye.focusX,left+widest+3,box.left-9-widest)
    const step=narrow?Math.min(h*.292,radius*1.51):h*.189
    const near=eye.elevation<.38 || this.view.zoom>1.32
    for(const [side,column] of [entries.slice(0,mid),entries.slice(mid)].entries()){
      column.sort((a,b)=>a.y-b.y)
      // Reserve the real multiline height of every remaining label before
      // placing the next one. Keep the usual spacing wherever it still fits.
      const total=column.reduce((sum,p)=>sum+p.height,0)
      const gap=bound((bottom-top-total)/Math.max(1,column.length-1),0,6)
      let cursor=top,remaining=total+(column.length-1)*gap
      for(const [rank,p] of column.entries()){
        const {node,line,width,height}=p
        const offset=Math.max(Math.min(w*.39,radius*1.23),radius*.84+width/2)
        const y=start+h*.524+(rank-(column.length-1)*.5)*step
        const ty=bound(y,cursor+height/2,bottom-remaining+height/2)
        // A stacked toolbar only occupies the top rows. Pushing the lower
        // labels in as well can put their centres on the ingredient itself,
        // which suppresses the leader and hides the label at modest zoom.
        const margin=ty-height/2>=controlsBottom?6:left
        const tx=side ? bound(eye.focusX+offset,split+3+width/2,box.left-6-width/2)
                      : bound(eye.focusX-offset,margin+width/2,split-3-width/2)
        cursor=ty+height/2+gap
        remaining-=height+gap
        node.hidden=near || Math.abs(tx-p.x)<14 || p.y<box.header || p.y>this.plan.height-box.bottom+28
        if(node.hidden)continue
        node.style.transform=`translate3d(${tx}px,${ty}px,0) translate(-50%,-50%)`
        line.style.transform=`rotate(${Math.atan2(p.y-ty,p.x-tx)}rad)`
        line.style.width=Math.hypot(p.x-tx,p.y-ty)+'px'
      }
    }
  }
  private paint() {
    if (!this.plan) return
    const frame=this.table?this.plan:this.plane
    const {view:v,aim}=this.frame(), {focus, nodes, w, h} = frame
    if(this.motion)this.invalidate()
    v.x=bound(v.x,-w*v.zoom*.73,w*v.zoom*.73)
    v.y=bound(v.y,-h*v.zoom*.73,h*v.zoom*.73)
    const camera=this.table?eye(this.table,v,this.lens||this.motion?aim:undefined):undefined
    if(this.table&&camera) {
      if(this.lens?.kind==='food' && this.lens.index>0 && !this.motion){
        const marker=$('detail-aim')
        const {x,y}=camera.project(this.lens.aim)
        const {box,height}=this.plan
        marker.hidden=x<16||x>box.left-16||y<box.top||y>height-box.bottom
        if(!marker.hidden)marker.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`
      }
      for(const target of targets(this.table,camera,v)){
        const {i,x,y,r,top,bottom,labelY,offset,factor,zIndex,hidden,hub}=target
        const btn=this.buttons[i]
        btn.hidden=hidden
        if(hidden)continue
        btn.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%) scale(${factor})`
        btn.style.zIndex=String(zIndex)
        if(!hub){
          btn.style.setProperty('--rx',Math.max(30,r*1.93/factor)+'px')
          btn.style.setProperty('--ry',Math.max(27,(top+bottom)/factor)+'px')
          btn.style.setProperty('--baseline',(labelY-y)/factor+'px')
          btn.style.setProperty('--nudge',offset+'px')
          btn.classList.toggle('no-name',!target.caption)
        }
      }
    } else for (let i=0; i<nodes.length; i++) {
      const p = project(nodes[i],focus,v)
      this.buttons[i].style.transform = `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-50%) scale(${v.zoom})`
    }
    if (!this.scene) {
      this.lines.style.transformOrigin=`${focus.x}px ${focus.y}px`
      this.lines.style.transform=`translate(${v.x}px,${v.y}px) scale(${v.zoom})`
    }
    const pct = Math.round(v.zoom*100)+'%'
    if ($('percent').textContent!==pct) $('percent').textContent = pct
    this.animateServing()
    this.hand=this.table?.inspect&&!this.lens&&!this.motion&&camera&&!this.paused?
      picking(camera,vesselFor(this.plan.focus.dish!),this.pose?.offset):undefined
    const still=!this.pose&&this.table?.inspect&&!this.lens&&!this.motion&&!this.spinning&&!this.contacts.size
    const home=!v.x&&!v.y&&!v.yaw&&!v.pitch&&v.zoom===1
    this.scene?.draw(frame,v,this.table,camera,still?(home?'home':'custom'):undefined,this.pose)
    if(camera)this.annotate(camera)
  }
}
