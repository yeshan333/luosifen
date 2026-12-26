import { bound, type Point } from './layout.ts'
import { pair } from './side.ts'
import { servingScale } from './serveware.ts'
import type { Vessel } from './vessels.ts'
import type { CameraView } from './space.ts'
import { chopstick } from './strands.ts'

export type Touch={x:number,z:number}
export type ServingPose={
  offset:Point, sway:number, time:number, steam:number,
  ripple?:Touch & {age:number}, drop?:Touch & {fall:number}
}
export const rest=():Point=>({x:0,y:0,z:0})
const smooth=(v:number)=>{
  const u=bound(v,0,1)
  return u*u*(3-2*u)
}
const magnitude=(p:Point)=>Math.hypot(p.x,p.y,p.z)
const difference=(x:number,y:number,ax:number,ay:number,bx:number,by:number)=>{
  const dx=bx-ax,dy=by-ay
  const t=bound(((x-ax)*dx+(y-ay)*dy)/Math.max(.001,dx*dx+dy*dy),0,1)
  return Math.hypot(x-ax-t*dx,y-ay-t*dy)
}

// Match the main bowl's transform in Stage.place, including the off-centre
// serving next to the small bowl of stock in the Rong'an set.
export function picking(camera:CameraView,v:Vessel,offset=rest()){
  const scale=servingScale(v),paired=v.kind!=='art'&&v.shape==='pair'
  const dx=paired?pair.mainX:0,dz=paired?pair.mainZ:0
  const project=([x,y,z]:number[])=>camera.project({x:(x+dx+offset.x)*scale,
    y:(y+offset.y)*scale,z:(z+dz+offset.z)*scale})
  const grip=project(chopstick(.3,0))
  const {ca,sa,ce,se,focal,pos,focusX,focusY}=camera
  return {
    grip,
    hit(x:number,y:number,touch:boolean){
      for(const side of [-1,1]){
        const a=project(chopstick(-.316,side)),b=project(chopstick(1.518,side))
        const tolerance=Math.max(touch?22:10,grip.scale*scale*.046)
        if(difference(x,y,a.x,a.y,b.x,b.y)<tolerance)return true
      }
      return false
    },
    // Intersect the ray with the local broth plane. A nearly edge-on
    // camera can look across or below the surface; reject such rays.
    broth(x:number,y:number):Touch|undefined{
      const u=(x-focusX)/focal,v=(y-focusY)/focal
      const depth=(pos.y-.025*scale)/(se+ce*v)
      if(!(depth>0)||pos.y<=.025*scale)return
      const bx=(pos.x+depth*(ca*u+sa*(se*v-ce)))/scale-dx
      const bz=(pos.z+depth*(-sa*u+ca*(se*v-ce)))/scale-dz
      if(bx*bx+bz*bz<.93**2)return {x:bx,z:bz}
    },
    drag(x:number,y:number){
      const unit=grip.scale*scale
      const side=bound(x/unit,-.31,.31)
      const height=bound(-y/(unit*Math.max(.54,ce)),-.315,.365)
      return {x:bound(offset.x+ca*side,-.31,.31),y:bound(offset.y+height,-.315,.365),z:bound(offset.z-sa*side,-.31,.31)}
    }
  }
}

// A gesture has a finite time line. After the last visible disturbance the
// viewport draws the exact resting mesh once, then stops requesting frames.
export class ServingMotion {
  private kind:'lift'|'drag'|'settle'|'tap'|'hold'
  private start:Point
  private where?:Touch
  private time=0
  private last:number
  readonly reduced:boolean
  private liquid:boolean
  private lag=0
  private target:Point
  private paused=false
  constructor(kind:'lift'|'drag'|'tap',now:number,reduced:boolean,liquid:boolean,offset=rest(),where?:Touch){
    this.kind=kind==='lift'&&reduced?'hold':kind
    this.last=now
    this.start=this.target=this.kind==='hold'?{x:.068,y:.322,z:.004}:offset
    this.reduced=reduced
    this.liquid=liquid
    this.where=where
  }
  get running(){return this.kind!=='hold'&&!this.paused}
  get holding(){return this.kind==='hold'}
  get dragging(){return this.kind==='drag'}
  get action(){return this.kind==='tap'?'broth':'lift'}
  drag(p:Point){
    if(!this.dragging)return
    const d=this.target.x-p.x+.46*(p.y-this.target.y)
    this.lag=this.reduced?0:bound(this.lag+d*.56,-.118,.118)
    this.target=p
    this.paused=false
  }
  release(now:number,from=this.target){
    this.kind='settle'
    this.start=from
    this.time=0
    this.last=now
    this.paused=false
  }
  sample(now:number):ServingPose|undefined{
    const dt=bound((now-this.last)/1000,0,.068)
    if(!this.reduced&&!this.paused)this.time+=dt
    this.last=now
    const t=this.time
    const pose:ServingPose={offset:this.target,sway:0,time:t,steam:0}
    if(this.kind==='hold')return pose
    if(this.kind==='drag'){
      this.lag*=Math.exp(-dt*9)
      pose.sway=this.lag
      this.paused=this.reduced||t>1.56&&Math.abs(this.lag)<.0004
      if(this.reduced)return pose
      pose.steam=smooth(t*5)*smooth((1.55-t)*1.7)
      if(this.liquid&&t<1.12)pose.ripple={x:.056,z:.28,age:t}
      return pose
    }
    if(this.reduced)return
    if(this.kind==='tap'){
      if(t>=1.29)return
      pose.ripple={...this.where!,age:t}
      pose.steam=.86*smooth(t*6)*smooth((1.29-t)*1.37)
      return pose
    }
    const automatic=this.kind==='lift'
    const length=automatic?2.38:1.38
    if(t>=length)return
    if(automatic){
      // Dip, lift, briefly hold, then settle. Lateral inertia trails the
      // hand, and fades before the final resting frame.
      const lift=smooth((t-.135)/.72),lower=smooth((t-1.075)/.735)
      const f=lift-lower,tail=Math.max(0,t-1.78)
      const bob=Math.sin(tail*16)*Math.exp(-tail*6)*smooth((length-t)*3)
      const dip=-.052*smooth(t/.145)*(1-smooth((t-.145)/.23))
      pose.offset={x:.074*f-.022*Math.sin(5*t)*f,y:.349*f+dip-.024*bob,z:.038*f}
      pose.sway=(.062*Math.sin(7.3*t-1)*Math.sin(Math.PI*lift)+.044*Math.sin(8*t)*f-.034*bob)
    }else{
      const k=(1-smooth(t/.57))-.098*Math.sin(Math.max(0,t-.52)*16)*Math.exp(-Math.max(0,t-.52)*6)*smooth((length-t)*3)
      pose.offset={x:this.start.x*k,y:this.start.y*k,z:this.start.z*k}
      pose.sway=(this.lag*Math.exp(-t*8)+(.52*this.start.x+.24*this.start.y)*Math.sin(t*10)*Math.exp(-t*3.2))*smooth((length-t)*3)
    }
    pose.steam=smooth(t*5)*smooth((length-t)*1.22)*(automatic?1:.79)
    if(this.liquid){
      const hit=automatic?1.08:.28
      const contact=automatic?{x:.098,z:.258}:{x:.064,z:.21}
      if(t>=hit)pose.ripple={...contact,age:t-hit}
      else if(automatic){
        if(t>.655)pose.drop={...contact,fall:(t-.826)/(hit-.826)}
        if(t>.19)pose.ripple={x:-.037,z:.256,age:t-.19}
      }
    }
    if(!automatic&&magnitude(this.start)<.001&&!this.liquid)return
    return pose
  }
}
