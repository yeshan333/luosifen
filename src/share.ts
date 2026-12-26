import type { Dish } from './atlas.ts'
import { about, cityLabel, locale, roman, t, titleOf } from './i18n.ts'
import { publicOrigin, xIntent } from './intent.ts'
import { vesselFor } from './vessels.ts'

export const dishSlug=(d:Dish)=>roman[d.name].replace(/[^a-z0-9]/g,'')
export const dishPath=(d:Dish)=>'/s/'+locale.toLowerCase()+'/'+dishSlug(d)+'/'

export function dishIntent(d:Dish,view:string) {
  const query=[]
  if(['vessel','food','inspect','flat'].includes(view))query.push('view='+view)
  if(vesselFor(d).kind==='art')query.push('bowl=art')
  const url=publicOrigin+dishPath(d)+(query.length?'?'+query.join('&'):'')
  const lead=titleOf(d)+' · '+cityLabel(d)
  const sentence=about(d).match(/^.*?[。！？]|^.*?[.!?](?=\s|$)/)?.[0]
  const text=lead+'\n'+(sentence && lead.length+sentence.length<(locale==='en'?200:108) ? sentence+'\n' : '')+
    '#'+t('中国粉食图谱').replaceAll(' ','')
  return xIntent(text,url)
}
