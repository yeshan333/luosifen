import records from '../data/vessels.json' with {type:'json'}
import service from '../data/servings.json' with {type:'json'}
import type { Dish } from './atlas.ts'

export type Vessel=typeof records[number]&{
  index:number, kind:'art'|'local'|'example'|'historic'|'shop'|'generic', dish?:string, photo?:string, extra?:string, profile?:string
}
export const vesselCategories={local:'当地用法',historic:'旧时吃法',example:'图文实例',shop:'同类参照',generic:'器形示意',art:'风物创作'} as const
export function vesselKeywords(v:Vessel){
  if(v.kind==='generic')return ''
  const tags=v.shape==='basin'?'铁盆 钢盆 不锈钢 steel basin tie piang tiepiang':
    v.shape==='canteen'||v.shape==='pair'?'不锈钢 钢碗 steel bowl':''
  return [v.name,v.english,tags].join(' ').trim()
}
export const vessels:Vessel[]=records.map((entry,index)=>({...entry,index,kind:'art'}))
export const serviceWare:Vessel[]=service.map((entry,i)=>({
  ...entry,area:entry.dish,motif:entry.shape,palette:'',index:vessels.length+i,kind:entry.kind as Vessel['kind']
}))
export const served=serviceWare.filter(v=>v.dish)
// Plain vessels are reused across dishes. Each unique shape is photographed
// empty only once. The remaining tiles show the actual dish on that shape.
// A serving can share a category with another vessel but have a distinct rim and foot.
const profileKey=(v:Vessel)=>v.profile??v.shape
export const emptyWare=[...new Map(serviceWare.map(v=>[profileKey(v),v])).values()]
export const servingTiles=[...emptyWare,...served]
export const servingColumns=Math.ceil(Math.sqrt(servingTiles.length*30/46))
export const servingRows=Math.ceil(servingTiles.length/servingColumns)
export function servingTileIndex(v:Vessel,filled:boolean){
  return filled&&v.dish?emptyWare.length+served.indexOf(v):emptyWare.findIndex(t=>profileKey(t)===profileKey(v))
}
const orders=new Map(served.map(v=>[v.dish,v]))
const plain=new Map(serviceWare.filter(v=>v.kind==='generic').map(v=>[v.shape,v]))
const regions=new Map(vessels.map(v=>[v.area,v]))

type Order=Pick<Dish,'name'|'province'|'place'|'method'>
// The decorative collection is opt-in, one dish at a time. A regional
// reference for a motif says nothing about a shop's serving vessel.
const selected=new Set<string>()
export function selectDesign(name:string,on:boolean){
  if(on)selected.add(name)
  else selected.delete(name)
}

export function servingFor(d:Order):Vessel {
  const verified=orders.get(d.name)
  if(verified)return verified
  const shape=d.name.includes('砂锅')?'claypot':d.name.includes('火锅')?'hotpot':
    d.name==='麻豆碗粿'?'roundwhite':d.method==='甜食'?'teacup':/^(热炒|蒸卷|烘烤|油炸|制粉|煎焖|蒸制)$/.test(d.method)?'plate':
    /^(干拌|凉拌|拌食)$/.test(d.method)?'roundwhite':'white'
  return plain.get(shape)!
}

export function vesselFor(d:Order):Vessel {
  return selected.has(d.name)?designFor(d):servingFor(d)
}

export function designFor(d:Order):Vessel {
  const area=d.province==='广西' ? d.place.split('·')[0] : d.province
  const key=area==='桂林' && d.method==='干拌' && d.place==='桂林' ? '桂林·卤粉' : area
  const v=regions.get(key)
  if(!v) throw new Error('缺少碗款 '+d.name)
  return v
}
