import { compactName, english } from './i18n.ts'
import { bound, type Layout, type Node, type Point, type View } from './layout.ts'

export type Mode = 'graph' | 'inspect' | 'flat'
export type Placed = Point & { node:Node, radius:number }
export type Table = ReturnType<typeof arrange>
export type CameraView = ReturnType<typeof eye>
export const incline = .605
export const lowAngle = .125
export const highAngle = Math.PI / 2 - .016
export const floorY = -.72

// One world unit is the radius of the main bowl. Unproject the opening
// composition once. The objects then stay fixed in space throughout an orbit.
export function arrange(plan: Layout, inspect: boolean) {
  const { w,h,box,focus,width,height } = plan
  const tall = w<565 && !(box.short && w>=455)
  const low = box.short && !tall
  const center = {
    x: focus.x,
    y: focus.y + h * (inspect ? .078 : tall ? (h<425?-.043:-.015) : low ? -.043 : -.039)
  }
  const radius = inspect
    ? Math.min(h*.345, w*(tall?.292:.291), 455)
    : Math.min(h*(tall?.195:low?.206:.216), w*(tall?.181:low?.114:.149),202)
  const focal = Math.max(height*(tall && !inspect?2.5:1.38),box.left*1.23,6.6*radius)
  const distance = focal/radius
  const sin = Math.sin(incline), cos = Math.cos(incline)
  const top=box.top+(height-box.top-box.bottom-h)*.5
  const compact=!low&&!tall&&(w<814||h<500)
  // Aim the chopstick handles into the empty part of each graph. The isolated
  // bowl keeps the full height and orientation used by picking and close-ups.
  const serving = inspect || (compact && h>w*.88) ? {yaw:0,drop:0}
    : tall ? (h>=w*1.35 ? {yaw:-.42,drop:.13} : {yaw:-1.08,drop:.20})
    : low ? {yaw:-.48,drop:.26}
    : compact ? {yaw:-.29,drop:.16} : {yaw:-.135,drop:.17}
  // The first wide layouts have the full set of neighbours but less than
  // 1024 px of working width. Allow for a second line in long captions.
  const clearance = compact || low || tall ? 0 : Math.max(0,(1024-w)*.105)
  const points = new Map<Node,Placed>()
  const at = (node:Node) => points.get(node)!
  for (const node of plan.nodes) {
    if (node===focus) {
      points.set(node, {node,x:0,y:0,z:0,radius:1})
      continue
    }
    let px = node.x, py = node.y
    const hub = node.kind==='facet'
    if (hub && !tall && !low) {
      // Leave room above the soup for the chopsticks and lifted noodles.
      if (node.id==='base') { px -= (compact?.09:.105)*w; py -= (compact?.023:.011)*h }
      if (node.id==='province') { px-=.045*w; py+=h<430?.063*h:.037*h }
      if (node.id==='taste') { px+=.026*w; py-=.006*h }
      if (node.id==='ingredient') { px-=.025*w+clearance; py+=h<430?-.002*h:.024*h }
      if (node.id==='method') { px+=.029*w+clearance; py+=.012*h }
    } else if (hub && tall) {
      if (node.id==='base') { px-=.056*w; py-=.038*h }
      if (node.id==='province') { px-=.048*w;py+=.019*h }
      if (node.id==='taste') { px+=.034*w; py-=.049*h }
      if (node.id==='ingredient') { px-=.051*w;py-=.045*h }
      if (node.id==='method') { px+=.069*w;py-=.045*h }
    } else if (hub && low) {
      if(node.id==='province') {px-=w*.015;py+=h*.05}
      if(node.id==='base') px+=w*.045
      // Two-line dish names need space above the taste button on short screens.
      if(node.id==='taste')py+=Math.max(0,205-h)*.28
      if(node.id==='ingredient') { px+=w*.018;py-=h*.014 }
      if(node.id==='method') {px-=w*.026;py-=Math.min(h*.036,(h-150)*.12)}
    }
    if (!hub) {
      py -= node.size*(low?.04:.049)
      if(tall) {
        if(node.id==='d00'||node.id==='d10')py-=Math.min(h*.024,9)
        if(node.id==='d20') {px+=w*.009;py-=h*(h<360?.042:.019)+bound((300-h)*.11,0,3.5)}
        if(node.id==='d30'||node.id==='d40')py=Math.min(py,top+h-node.size*.47-29)
      }else if(low){
        if(node.id==='d00'||node.id==='d10')py-=h*.019
        if(node.id==='d30'||node.id==='d40')px+=w*(node.id==='d40'?-.023:.023)
      } else {
        if(node.id==='d00'||node.id==='d20')py-=Math.min(h*.018,9)
        if(node.id==='d01')px-=compact?.054*w:clearance
        if(node.id==='d30')px+=clearance
        if(compact && node.id==='d41')py-=.055*h
        if(compact && node.id==='d31')py-=.014*h
        if(node.id==='d11'){ px+=.012*w;py-=.023*h }
        if(node.id==='d10' && !compact)py-=h*.016+Math.max(0,(566-h)*.10)
        if(node.id==='d10' && compact){ px+=.027*w;py-=.013*h }
      }
    }
    const a = (px-center.x)/focal, b = (py-center.y)/focal
    // Raise the back row and lower the front row in tiers. On a phone, a
    // single horizontal table would turn into one long thin line side-on.
    const aim = (hub ? 1 : node.size*.55)/radius
    const depthAt = (y:number) => (distance*sin-y)/(sin+b*cos)
    const tier = tall ? .63 : low ? .29 : .35
    const heightAt=(base:number)=>base*(1-tier)-tier*b*distance/(cos-b*sin)
    const scale = hub ? 0 : bound(aim*(.57 + .43*depthAt(heightAt(floorY+.72*aim))/distance),.185,.764)
    const y = heightAt(hub ? -.48 : floorY + .72*scale)
    const z = (b*distance+(cos-b*sin)*y)/(sin+b*cos)
    points.set(node,{node,x:a*depthAt(y), y,z,radius:scale})
  }
  return {plan,inspect,width,height,center,radius,distance,focal,at,points,serving}
}

// This is the same pinhole projection as PerspectiveCamera.setViewOffset.
// It also works in the native JS runtime, which has no DOM layout engine.
export function eye(table: Table, v:View, aim?:Point) {
  const {center,width,height,plan:{box}} = table
  const elevation = incline+v.pitch, azimuth = v.yaw
  const ca=Math.cos(azimuth), sa=Math.sin(azimuth)
  const ce=Math.cos(elevation), se=Math.sin(elevation)
  let focusX=center.x+v.x, focusY=center.y+v.y
  const focal=table.focal*v.zoom
  // Dolly back as the long axis of the arrangement turns across a narrow
  // viewport. Fit the bowls at 100% without undoing intentional zoom or pan.
  let distance=table.distance
  const turn=Math.min(1,Math.hypot(2*Math.sin(azimuth/2),v.pitch)*4)
  if (!table.inspect && turn>0) {
    const roomX=Math.max(85,Math.min(center.x,box.left-center.x)-7)
    const roomTop=Math.max(70,center.y-box.top+4)
    const roomBottom=Math.max(70,height-box.bottom-center.y-23)
    let fit=distance
    for (const p of table.points.values()){
      if(p.node.kind!=='dish')continue
      const front=sa*p.x+ca*p.z
      const dx=Math.abs(ca*p.x-sa*p.z), dy=se*front-ce*p.y
      const along=front*ce+p.y*se
      const across=(dx+p.radius*1.05)/roomX
      const vertical=dy>0?(dy+p.radius*(.76*ce+.81*se))/roomBottom:(-dy+p.radius*se)/roomTop
      fit=Math.max(fit,along+table.focal*Math.max(across,vertical))
    }
    distance+=(Math.min(fit,distance*(box.left<550?3.42:2.25))-distance)*turn*turn*(3-2*turn)
  }
  const pos = {x:sa*ce*distance, y:se*distance, z:ca*ce*distance}
  const project = ({x,y,z}:Point)=>{
    const front = sa*x+ca*z
    const depth = distance - (front*ce+y*se)
    const scale=focal/Math.max(.01,depth)
    return {
      x:focusX+(ca*x-sa*z)*scale, y:focusY+(se*front-ce*y)*scale,
      depth, scale
    }
  }
  // Pan the frustum, not the subject. Reproject every frame so the selected
  // ingredient stays on its pivot during rotation, zoom and window resizing.
  if(aim && table.inspect) {
    const target=project(aim)
    focusX+=center.x+v.x-target.x
    focusY+=center.y+v.y-target.y
  }
  return { project,pos,distance,focusX,focusY,width,height,ce,se,focal,elevation,ca,sa }
}

export function targets(t:Table, camera:CameraView, view:View) {
  const {plan:{nodes,box},inspect}=t
  const moved = Math.abs(view.yaw)+Math.abs(view.pitch)>.002 || Math.abs(view.zoom-1)>.025
  const list=nodes.map((node,i)=>{
    const p=t.at(node), {x,y,depth,scale}=camera.project(p)
    const hub=node.kind==='facet', main=i===0
    const factor=bound(view.zoom**.43,.72,1.32)
    const r=p.radius*scale
    const dist=depth/camera.distance
    // Keep the pointer over the soup, with the caption below the foot.
    const bottom=r*Math.max(.72*camera.ce+.44*camera.se,.48*camera.ce+.81*camera.se,camera.se*1.01)
    const reach=r/Math.max(.55,1-p.radius*camera.ce*.82/Math.max(.5,depth))
    const top=(camera.se+.1*camera.ce)*r
    const cy=y+(bottom-top)*.5
    const labelY=y+bottom*(.99+.09*camera.se)+2
    const units=english()?compactName(node.label).length*.58:node.label.length
    const width=hub ? Math.min(166,48+units*node.font) : main ? 32+units*node.font :
      english()?Math.max(98,Math.min(170,units*node.font+12)):units*node.font+8
    const half=width*.5*factor
    const offset=main || hub || view.zoom>1.06 || view.x!==0 ? 0 : (bound(x,half+4,box.left-half-4)-x)/factor
    const zIndex=main?900:Math.max(1,Math.round(460-dist*180))+(hub?45:0)
    const hidden = (inspect && !main) || depth<.08 ||
      x+Math.max(half,reach)<0 || x-Math.max(half,reach)>box.left+12 ||
      cy+bottom+45<box.header || cy-top-28>t.height
    return {i,node,main,hub,x,y:cy,depth,dist,r:reach,top,bottom,half,offset,labelY,zIndex,factor,hidden,caption:!inspect}
  })
  if (moved && !inspect) {
    // Foreground objects occlude rear captions. Use the same hit regions for
    // pointer and keyboard users. The data itself stays available in the panel.
    const obstacles: {x:number,y:number,w:number,h:number}[]=[]
    const overlaps=(x:number,y:number,w:number,h:number)=>obstacles.some(
      q=>Math.abs(q.x-x)<q.w+w && Math.abs(q.y-y)<q.h+h)
    for (const target of [list[0],...list.slice(1).sort((a,b)=>a.depth-b.depth)]) {
      if (target.hidden) continue
      const {x,y,r,main,hub,half,labelY}=target
      if (hub) {
        target.hidden=overlaps(x,y,half*.72,14)
        if (!target.hidden) obstacles.push({x,y,w:half,h:16})
      } else {
        if (!main && overlaps(x,y,r*.27,r*.20)) target.hidden=true
        if (!main && overlaps(x,labelY+12,half,12)) target.caption=false
        obstacles.push({x,y,w:r*.9,h:(target.top+target.bottom)*.43})
        if (!target.hidden && target.caption) obstacles.push({x,y:labelY+12,w:half,h:14})
      }
    }
  }
  return list
}
