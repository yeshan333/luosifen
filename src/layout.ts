import { branches, byName, groups, type Branch, type Dish, type Facet } from './atlas.ts'

export const bound = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high))
export type Point = { x: number, y: number, z: number }
export type Node = Point & {
  id: string, size: number, kind: 'dish' | 'focus' | 'facet' | 'area' | 'nation',
  dish?: Dish, branch?: Branch, label: string, font: number, offset?: number
}
export type Link = { a: Node, b: Node, key: Facet, bend: number }
export type View = { zoom: number, x: number, y: number, yaw: number, pitch: number }
export const newView = (): View => ({zoom: 1, x: 0, y: 0, yaw: 0, pitch: 0})
export type Layout = ReturnType<typeof layout>
type Anchor = [number, number, number]
type Cluster = [Anchor, ...Anchor[]]

// Coordinates are for five semantic branches, independent of the dish selected.
// Each branch starts with its hub followed by available positions for examples.
const wide: Cluster[] = [
  [[.289,.308,0], [.119,.208,1.06], [.279,.086,.92], [.096,.481,.88]],
  [[.532,.202,0], [.446,.062,.85], [.678,.086,.99]],
  [[.736,.357,0], [.867,.206,1.04], [.895,.483,.86]],
  [[.679,.686,0], [.844,.754,1], [.655,.87,.91], [.478,.845,.88]],
  [[.296,.675,0], [.266,.868,1.02], [.110,.733,.90]],
]
const compact: Cluster[] = [
  [[.281,.317,0], [.115,.19,1.03], [.305,.083,.93]],
  [[.530,.192,0], [.709,.074,.90]],
  [[.737,.371,0], [.883,.163,1], [.895,.50,.92]],
  [[.723,.714,0], [.799,.85,1], [.518,.874,.95]],
  [[.266,.732,0], [.312,.865,.96], [.094,.546,1]],
]
// Keep short phones in landscape interactive: each branch has one example
// and the larger labels sit in separate columns on either side of the focus.
const low: Cluster[] = [
  [[.235,.398,0], [.103,.121,1]],
  [[.539,.121,0], [.347,.100,.91]],
  [[.744,.395,0], [.894,.106,.96]],
  [[.762,.682,0], [.900,.695,.97]],
  [[.247,.682,0], [.100,.695,.97]],
]
const portrait: Cluster[] = [
  [[.224,.298,0], [.146,.096,1]],
  [[.512,.191,0], [.795,.075,.92]],
  [[.791,.336,0], [.869,.506,.95]],
  [[.754,.737,0], [.752,.894,.99]],
  [[.209,.737,0], [.242,.894,1]],
]
export function frame(width: number, height: number, panel: boolean) {
  const mobile = width < 800
  const small = height < 675 || width < 1100
  const short = height < 500 || (mobile && height < 555)
  const header = short ? 48 : mobile ? 60 : small ? 62 : 76
  const side = mobile ? 0 : bound(Math.round(width * .261), small ? 276 : 310, 404)
  const gap = small ? 14 : 24
  const left = width - (panel && !mobile ? side + gap + 6 : 0)
  const top = header + (short ? 49 : mobile ? 68 : small ? 59 : 85)
  const bottom = short ? (mobile && panel ? (width<455?106:64) : 49) : mobile ? (panel ? 159 : 63) : small ? 59 : 75
  return { mobile, small, short, header, side, gap, left, top, bottom }
}

export function layout(width: number, height: number, panel: boolean, root: Dish, pool: Dish[]) {
  const box = frame(width, height, panel)
  const { mobile, left, top, bottom, short } = box
  const landscape = short && left >= 455
  const available = Math.max(156, height - top - bottom)
  const w = Math.min(left, available * (landscape ? 4.3 : mobile ? 1.28 : 2.05))
  const h = Math.min(available, w * (mobile ? 1.6 : 1.23))
  const dx = (left - w) * .5
  const dy = top + (height - top - bottom - h) * .5
  const pattern = landscape ? low : w < 565 ? portrait : (w < 814 || h < 500 ? compact : wide)
  const unit = Math.min(h * (landscape ? .191 : .15), w * (pattern === portrait ? .174 : .101), 117)
  const font = bound(Math.min(w / 57, h / 37), short ? 11 : mobile ? 12 : 13, 17)
  const focusSize = short ? Math.min(h * .307, w*.183, 90) : bound(Math.min(h * (pattern === portrait ? .212 : .242), w * (pattern === portrait ? .264 : .177)), mobile ? 58 : 81, 199)
  const focus: Node = {
    id: 'focus', kind: 'focus', label: root.name, dish: root, size: focusSize,
    x: dx + w * .495, y: dy + h * (landscape ? .423 : .457), z: 53, font: bound(focusSize * .15, mobile ? 16 : 18, 24)
  }
  const list = branches(root, pool, pattern.map(c => c.length - 1))
  const nodes = [focus]
  const links: Link[] = []
  list.forEach((b,i) => {
    const [anchor,...leaves] = pattern[i]
    const [x,ay] = anchor
    const y = pattern===wide && i>=3 && root.name.length>=8 ? Math.max(ay,.711) : ay
    const hub: Node = {
      id: b.key, label: b.value, kind: 'facet', branch: b, size: short ? 27 : mobile ? 31 : h < 480 ? 33 : 39,
      x: dx + x * w, y: dy + y * h, z: 18 + 10 * Math.cos(i * 2),
      font: bound(font + 1, short ? 12 : mobile ? 13 : 14, 18)
    }
    nodes.push(hub)
    links.push({ a: focus, b: hub, key: b.key, bend: [-.17,.13,-.135,.125,-.15][i] })
    b.samples.forEach((d,j) => {
      const [sx,sy,scale] = leaves[j]
      const node: Node = {
        id: 'd' + i + j, label: d.name, kind: 'dish', dish: d,
        size: unit * scale, x: dx + sx * w, y: dy + sy * h - (short && pattern===portrait && sy>.8 ? 3 : 0), z: -14 + 36 * Math.sin(i * 3 + j),
        font: bound(font * (d.name.length >= 7 ? .90 : 1), short ? 11 : mobile ? 11 : 12, 17)
      }
      // Keep longer local names away from the edge of the detail panel.
      const half = (node.label.length * Math.max(mobile && !short ? 12 : 11, node.font)*1.04)/2 + (mobile?4:8)
      node.offset = bound(node.x,half,left-half)-node.x
      nodes.push(node)
      links.push({ a: hub, b: node, key: b.key, bend: (j % 2 ? -.20 : .19) * (i % 2 ? -1 : 1) })
    })
  })
  return { box, w, h, width, height, focus, nodes, links, list }
}

export function project(p: Point, origin: Point, view: View) {
  const dx = p.x - origin.x, dy = p.y - origin.y
  const sx = Math.sin(view.yaw), cx = Math.cos(view.yaw)
  const sy = Math.sin(view.pitch), cy = Math.cos(view.pitch)
  const z = p.z * cx - dx * sx
  return {
    x: origin.x + view.x + (dx * cx + p.z * sx) * view.zoom,
    y: origin.y + view.y + (dy * cy - z * sy) * view.zoom,
    z: (dy * sy + z * cy) * view.zoom,
  }
}

export function controls(link: Link): [Point, Point, Point, Point] {
  const { a,b,bend } = link
  const dx = b.x - a.x, dy = b.y - a.y
  return [a,
    { x: a.x + dx * .34 - dy * bend, y: a.y + dy * .34 + dx * bend, z: a.z - 18 },
    { x: a.x + dx * .72 - dy * bend * .70, y: a.y + dy * .72 + dx * bend * .70, z: b.z - 12 }, b]
}

// Browsing regions are deliberately a schematic, with no geographic boundary
// approximations. Each province is linked once, in one and only one group.
const atlasAnchors: [keyof typeof groups, number, number, string, Facet][] = [
  ['华南', .301, .765, '柳州螺蛳粉', 'province'],
  ['西南', .171, .422, '蒙自过桥米线', 'ingredient'],
  ['华中', .684, .765, '长沙米粉', 'taste'],
  ['华东', .827, .422, '南昌拌粉', 'method'],
  ['华北', .50, .067, '老北京凉粉', 'base'],
  ['西北', .202, .081, '新疆炒米粉', 'taste'],
  ['东北', .788, .081, '哈尔滨大拉皮', 'ingredient'],
]
export function country(width: number, height: number): Layout {
  const box = frame(width,height,false)
  const w = Math.min(width,1800)
  const h = height - box.header
  const dx = (width - w)*.5
  const focus:Node = {
    id:'nation',kind:'nation',label:'中国粉食',size:bound(Math.min(w*.198,h*.27),126,246),
    x:width/2,y:box.header+h*.484,z:45,font:26
  }
  const nodes=[focus], links:Link[]=[]
  if (!box.mobile && height>=525) atlasAnchors.forEach(([name,x,y,representative,key],i)=>{
    const node:Node = {
      id:'area-'+i,kind:'area',label:name,size:bound(h*.096,41,94),
      dish:byName.get(representative),x:dx+w*x,y:box.header + h * (h < 590 ? (y>.65 ? .707 : y<.18 ? y-.012 : .396) : y) + (h<590 ? 6 : 10),z:i*6-50,font:17
    }
    nodes.push(node)
    links.push({a:focus,b:node,key,bend:[.09,-.12,-.15,.12,-.029,.14,-.105][i]})
  })
  return { box,w,h,width,height,focus,nodes,links,list:[] }
}
export const landmarks = atlasAnchors.map(([area,,,name])=>({area,dish:byName.get(name)!}))

// English captions in the planar view often need a second line. Move the
// matching icons and wire ends together. The 3D view keeps its own anchors.
export function englishPlane(plan: Layout):Layout {
  if(plan.focus.kind!=='focus')return plan
  const {box,w,h}=plan
  const landscape=box.short && w>=455, portrait=w<565&&!landscape
  const small=!portrait&&!landscape&&(w<814||h<500)
  const copies=new Map<Node,Node>()
  const nodes=plan.nodes.map(n=>{
    const copy={...n}
    copies.set(n,copy)
    if(n===plan.focus)return copy
    if(portrait){
      if(n.id==='d00'||n.id==='d10')copy.y-=Math.min(10,.033*h)
      if(n.id==='d20')copy.y-=11
      if(n.id==='d30'||n.id==='d40')copy.y-=Math.max(0,n.size*.5+28-h*.106)
      if(n.id==='province'){copy.y+=5;copy.x-=w*.045}
      if(n.id==='taste')copy.x+=w*.036
      if(n.id==='ingredient'){copy.x-=w*.046;copy.y-=Math.max(7,h*.034)}
      if(n.id==='method'){copy.x+=w*.065;copy.y-=Math.max(7,h*.034)}
    }else if(landscape){
      if(n.id==='d00'||n.id==='d10'||n.id==='d20')copy.y-=6
      // Allow a complete two-line name before the starch label in the top row.
      if(n.id==='base')copy.x+=Math.max(0,98-.19*w)
      // Leave a gap between a two-line caption and the central bowl.
      if(n.id==='d10')copy.y-=bound((224-h)*.12,0,7)
      if(n.id==='province'||n.id==='taste')copy.y+=6
      if(n.id==='ingredient')copy.x+=Math.min(w*.015,Math.max(0,w-465))
      if(n.id==='method')copy.x-=w*.027
      if(n.id==='d40')copy.x-=w*.015
      if(n.id==='d30')copy.x+=w*.024
    }else if(small){
      if(n.id==='d00'||n.id==='d20')copy.y-=8
      if(n.id==='province'||n.id==='taste')copy.y+=3
      if(n.id==='province')copy.x+=8
      if(n.id==='d31')copy.y-=5
      if(n.id==='d41')copy.y-=h*.052
    }else{
      if(n.id==='d10'||n.id==='d20')copy.y-=6
      if(n.id==='base'||n.id==='taste')copy.y+=9
      // Keep the two-line starch caption clear of the upper right dish.
      if(n.id==='d11')copy.x+=Math.max(0,(1024-w)*.06)
    }
    if(n.kind==='dish'){
      const half=Math.max(53,Math.min(84,box.left*.075))
      copy.offset=bound(copy.x,half+2,box.left-half-2)-copy.x
    }
    return copy
  })
  return {...plan,nodes,focus:nodes[0],links:plan.links.map(l=>({...l,a:copies.get(l.a)!,b:copies.get(l.b)!}))}
}
