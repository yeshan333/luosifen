import type { Dish } from './atlas.ts'
import { formOf, type Form, type Marker } from './food.ts'
import { isShaved } from './shapes.ts'
import { t, term } from './i18n.ts'
import { bound, type Point, type View } from './layout.ts'
import { vesselFor } from './vessels.ts'
import { incline, type Table } from './space.ts'

export type Lens={kind:'vessel'|'food',index:number,aim:Point,saved:View}
export function stops(d:Dish,markers:Marker[]){
  return [...markers].sort((a,b)=>Number(b.name===d.base)-Number(a.name===d.base))
}
export function stopName(d:Dish,name:string){
  if(name!==d.base)return d.name==='柳州螺蛳粉'&&name==='螺蛳'?t('螺汤'):term(name)
  if(isShaved(d))return t('凉粉条')
  if(d.name==='融水刮盆粉')return t('刮制米皮')
  if(d.name==='长安滤粉')return t('短圆粉')
  const names:Record<Form,Parameters<typeof t>[0]>={
    strands:d.family==='粉丝'?'粉丝':d.base==='大米'?'圆粉':'粉条',ribbons:'带状宽粉',
    rolls:'粉卷',jelly:'粉冻',dumplings:'粉饺',short:'短粉',bundle:'干粉束',sheets:'粉片',
    dessert:'甜品',paste:'粉糊',rounds:'粉圆',flakes:'粉皮块',cut:'切粉',
    pearls:'薯粉小粒',stuffed:'带馅粉团',cake:'蒸制糕粿',seared:'煎凉粉'
  }
  return t(names[formOf(d)])
}

export function closeUp(table:Table,d:Dish,marker?:Marker) {
  const {radius,plan:{box,h}}=table
  if(!marker) {
    // Look almost horizontally across the lip. Keep the silhouette, foot and
    // enough of the toppings in shot, including on a narrow portrait phone.
    const zoom=bound(Math.min((box.left-29)/(2.25*radius),h/(2.12*radius)),1.11,1.58)
    const pair=vesselFor(d).shape==='pair'
    return {aim:{x:0,y:pair?-.139:-.055,z:0},view:{x:0,y:0,zoom,pitch:(pair?.241:.181)-incline,yaw:0}}
  }
  const [x,y,z]=marker.point
  const main=marker.name===d.base,lifted=main&&y>.44
  const end=!main&&formOf(d)==='rolls'&&y<.18
  const pitch=(lifted?.47:end?.482:main?.88:1.02)-incline
  const yaw=lifted?-.115:end?.369:main?-.24:Math.atan2(x,z)
  const zoom=lifted?2.04:main?2.16:2.82
  return {aim:{x,y,z},view:{x:0,y:0,zoom,pitch,yaw}}
}

// Animate the point of interest along with the camera. Use the shorter arc
// across north, e.g. from 179° to -179°.
export function interpolate(from:View,to:View,a:Point,b:Point,fraction:number) {
  const f=bound(fraction,0,1)
  const k=f*f*(3-2*f),mix=(x:number,y:number)=>x+(y-x)*k
  const angle=to.yaw-from.yaw
  const yaw=from.yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*k
  return {view:{x:mix(from.x,to.x),y:mix(from.y,to.y),yaw,pitch:mix(from.pitch,to.pitch),zoom:mix(from.zoom,to.zoom)},
    aim:{x:mix(a.x,b.x),y:mix(a.y,b.y),z:mix(a.z,b.z)}}
}
