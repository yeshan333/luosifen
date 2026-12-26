import { dishes, type Dish } from './atlas.ts'
import { formOf } from './food.ts'
import { isShaved } from './shapes.ts'
import { servingFor, vesselFor } from './vessels.ts'

// These foods need a closer match than the shared illustration of a bowl of
// noodles. A rendered serving on a plain plate supplies no regional evidence.
const forms=new Set(['short','dumplings','flakes','cut','paste','rounds','sheets','dessert','pearls','cake','stuffed'])
export const previews=dishes.filter(d=>!servingFor(d).dish&&(
  forms.has(formOf(d)) || isShaved(d) || d.base==='芭蕉芋' ||
  /米干|皮渣|咯吱|小卷米粉|蟹膏粉|古蓬鱼仔粉|商洛神仙叶凉粉|岐山醋粉|信宜柴枪粉/.test(d.name)
))
export const previewColumns=Math.ceil(Math.sqrt(previews.length*30/46))
export const previewRows=Math.ceil(previews.length/previewColumns)
const tiles=new Map(previews.map((d,i)=>[d.name,i]))
export function previewIndex(d:Dish){
  return vesselFor(d).kind==='generic' ? tiles.get(d.name) : undefined
}
