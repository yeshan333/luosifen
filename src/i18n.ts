import dictionary from '../data/i18n/terms.json' with { type:'json' }
import records from '../data/i18n/dishes.json' with { type:'json' }
import notes from '../data/i18n/pairs.json' with { type:'json' }
import messages from '../data/i18n/messages.json' with { type:'json' }
import tables from '../data/i18n/scripts.json' with { type:'json' }
import type { Dish } from './atlas.ts'

type Strings=Record<string,string>
export type Locale='zh-CN'|'zh-TW'|'en'
export const languages:Record<Locale,string>={'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English'}
export let locale:Locale='zh-CN'
export const english=()=>locale==='en'
const preference='fen-atlas.lang.1'
export function parseLocale(key:string | null | undefined):Locale|undefined {
  const value=key?.trim().replaceAll('_','-').toLowerCase()
  if(!value)return
  if(/^en(-|$)/.test(value))return 'en'
  if(/^zh-(tw|hk|mo|hant)(-|$)/.test(value))return 'zh-TW'
  if(/^zh($|-(cn|sg|hans)(-|$))/.test(value))return 'zh-CN'
}
export function startLocale(native:boolean){
  let saved:Locale|undefined, route:Locale|undefined
  try{saved=parseLocale(localStorage.getItem(preference))}catch{}
  if(!native)route=parseLocale(new URLSearchParams(location.search).get('lang'))
  setLocale(route??saved??'zh-CN')
}
export function setLocale(next:Locale,persist=false) {
  locale=next
  if(typeof document!=='undefined'){
    document.documentElement.setAttribute('lang',locale)
    document.title=t('中国粉食图谱')
  }
  if(persist)try{localStorage.setItem(preference,locale)}catch{}
}
export const words:Strings=dictionary
export const profiles:Record<string,{title:string,about:string,short?:string}>=records
export const pairNotes:Strings=notes
export const {places,roman,hant,chars}:Record<'places'|'roman'|'hant'|'chars',Strings>=tables
const simplified:Strings=Object.fromEntries(Object.entries(chars).map(([a,b])=>[b,a]))
Object.assign(simplified,{蔔:'卜',衝:'冲',製:'制',乾:'干',谿:'溪',噹:'当',澂:'澄',箇:'个',滷:'卤',裡:'里',麵:'面',臺:'台',摺:'折',穀:'谷',臟:'脏'})
export const traditional=(s:string)=>hant[s]??s.replace(/[\u3400-\u9fff]/g,c=>chars[c]??c)
export const simplify=(s:string)=>s.replace(/[\u3400-\u9fff]/g,c=>simplified[c]??c)
export const zh=(s:string)=>locale==='zh-TW'?traditional(s):s
export const t=(s:keyof typeof messages,values?:Record<string,string|number>)=>{
  let template=english()?messages[s] : zh(s)
  if(!values)return template
  if(english() && values.n===1)template=template.replace(/\b(regions|entries|matches|sources|dishes|examples|designs)\b/g,
    m=>({entries:'entry',matches:'match',sources:'source',regions:'region',dishes:'dish',examples:'example',designs:'design'} as Strings)[m])
  return template.replace(/\{(\w+)\}/g,(_,k)=>String(values[k]))
}
// Only user-visible strings are localized. Data attributes, stored favorites,
// filters and URLs continue to use the original names in all three locales.
export const term=(s:string)=>english()?words[s]??places[s]??(messages as Strings)[s]??s:zh(s)
export const place=(s:string)=>english()?places[s]??words[s]??s:zh(s)
export const cityLabel=(d:Dish)=>[...new Set([d.province,...d.place.split('·')])].map(place).join(' · ')
export const titleOf=(d:Dish,short=false)=>{
  if(!english())return zh(d.name)
  const x=profiles[d.name]
  return short?x.short??x.title:x.title
}
export const about=(d:Dish)=>english()?profiles[d.name].about:zh(d.description)
export const listOf=(items:string[])=>items.map(term).join(english()?', ':'、')
export const paired=(c:{from:string,to:string,description:string})=>english()?pairNotes[c.from+'|'+c.to]:zh(c.description)
export const regionCount=(p:number,d:number)=>t('{n} 个省级地区',{n:p})+'　·　'+t('{n} 条记录',{n:d})
export const reading=(s:string)=>roman[s]?.split(' ').join('')??s
export const compactName=(name:string)=>english()?(profiles[name]?.short??profiles[name]?.title??term(name)):zh(name)
