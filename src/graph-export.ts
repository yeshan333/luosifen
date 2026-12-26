// Canonical edge and vertex keys stay identical in every file. A client can
// retain its joins, selections and graph coordinates when the text changes.
import { byName, exportGraph } from './atlas.ts'
import { places, profiles, traditional, words, pairNotes } from './i18n.ts'
import { servingFor } from './vessels.ts'
import metadata from '../data/i18n/graph.json' with {type:'json'}
export { exportGraph, dishes, sources, connections } from './atlas.ts'

const labels:Record<string,string>=metadata
type Translation='en'|'zh-TW'
export function localizedGraph(locale:Translation, graph=exportGraph()) {
  const isEnglish=locale==='en'
  const local=(key:string)=>{
    if(!isEnglish)return traditional(key)
    const translated=labels[key]??words[key]
    if(!translated)throw Error('Missing graph term '+key)
    return translated
  }
  const nodes: Array<(typeof graph.nodes)[number]&{typeLabel:string}>=graph.nodes.map(node=>{
    const {type,label}=node
    const base={...node,typeLabel:local(type)}
    if(type==='来源')return base
    if(type==='盛器'){
      const v=servingFor(byName.get(node.id.slice('盛器/'.length))!)
      return {...base,label:isEnglish?v.english:traditional(label),
        categoryLabel:local(node.category as string),description:isEnglish?v.about:traditional(v.note)}
    }
    if(type==='粉食'){
      const d=byName.get(label)!
      return {...base,
        label:isEnglish?profiles[label].title:traditional(label),
        description:isEnglish?profiles[label].about:traditional(d.description),
        categoryLabel:local(String(node.category)),
        aliases:isEnglish?d.aliases:d.aliases.map(traditional),
        originalName:label
      }
    }
    if(type==='地方'||type==='省级地区')return {...base,label:isEnglish?places[label]:traditional(label)}
    return {...base,label:local(label)}
  })
  const edges=graph.edges.map(edge=>{
    const localized={...edge,relationLabel:local(edge.relation)}
    if(edge.description)localized.description=isEnglish?
      pairNotes[edge.from.slice('粉食/'.length)+'|'+edge.to.slice('粉食/'.length)]:traditional(edge.description)
    return localized
  })
  return {locale,nodes,edges}
}
