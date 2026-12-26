import { places as placeNamesEn, profiles, roman, simplify, words } from './i18n.ts'
import { servingFor, vesselCategories, vesselKeywords } from './vessels.ts'
import records from '../data/dishes.json' with { type: 'json' }
import pairs from '../data/connections.json' with { type: 'json' }
import bibliography from '../data/sources.json' with { type: 'json' }

export type Dish = typeof records[number]
export type Source = { title: string, url: string }
export const dishes: Dish[] = records
export const sources: Record<string, Source> = bibliography
export const byName = new Map(dishes.map(d => [d.name, d]))
export const connections = pairs
export function counterparts(dish: Dish) {
  return connections.filter(c => c.from===dish.name || c.to===dish.name)
    .map(c => ({dish: byName.get(c.from===dish.name ? c.to : c.from)!, connection:c}))
}
export const groups = {
  华南: ['广西', '广东', '海南', '香港', '澳门'],
  西南: ['云南', '贵州', '四川', '重庆', '西藏'],
  华中: ['湖南', '湖北', '河南'],
  华东: ['江西', '福建', '浙江', '江苏', '安徽', '上海', '山东', '台湾'],
  华北: ['北京', '天津', '河北', '山西', '内蒙古'],
  西北: ['陕西', '甘肃', '宁夏', '青海', '新疆'],
  东北: ['辽宁', '吉林', '黑龙江'],
}
export const provinces = Object.values(groups).flat()
export const areaOf = (p: string) => Object.keys(groups).find(key=>groups[key as keyof typeof groups].includes(p))!
export function regionalMix(data: Dish[], key: 'province' | 'city') {
  const counts = new Map<string,number>()
  const hot = new Set(['柳州螺蛳粉','桂林米粉','南宁老友粉'])
  return data.map((d,i)=>{
    const label = key === 'city' ? cityOf(d) : d.province
    const rank = counts.get(label) ?? 0
    if (!hot.has(d.name)) counts.set(label,rank+1)
    return { d, rank:hot.has(d.name)? -1:rank, i }
  }).sort((a,b)=>a.rank-b.rank || a.i-b.i).map(v=>v.d)
}
export const facets = {
  family: { title: '粉类', icon: 'bowl', color: '#885339', pale: '#f8efe2' },
  province: { title: '地域', icon: 'pin', color: '#b4402c', pale: '#fceee7' },
  base: { title: '原料', icon: 'rice', color: '#a87320', pale: '#fcf3db' },
  taste: { title: '风味', icon: 'chili', color: '#ce6729', pale: '#fff0df' },
  method: { title: '做法', icon: 'pot', color: '#476f8f', pale: '#eaf2f5' },
  ingredient: { title: '配料', icon: 'leaf', color: '#487d60', pale: '#edf4e9' },
} as const
export type Facet = keyof typeof facets
export const keys: Facet[] = ['province','base','taste','method','ingredient']
export type Filter = Partial<Record<Facet | 'city', string>>
export const cityOf = (r: Dish) => r.place.split('·')[0]
export const locationOf = (r: Dish) => Array.from(new Set([r.province, ...r.place.split('·')])).join(' · ')
export const inFilter = (r: Dish, f: Filter) =>
  (!f.province || f.province === r.province) && (!f.city || f.city === cityOf(r)) &&
  (!f.base || f.base === r.base) && (!f.taste || f.taste === r.taste) &&
  (!f.family || f.family === r.family) && (!f.method || f.method === r.method) && (!f.ingredient || r.ingredients.includes(f.ingredient))

export function buckets(data: Dish[], key: keyof Filter) {
  const counts = new Map<string, number>()
  for (const r of data) {
    const values = key === 'ingredient' ? r.ingredients : [key === 'city' ? cityOf(r) : r[key]]
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  return [...counts].sort((a,b) => b[1] - a[1])
}

const variants: Record<string, string> = {
  '壯':'壮', '維':'维', '爾':'尔', '區':'区', '別':'别', '過':'过', '橋':'桥', '貳':'贰', '粵':'粤',
  '紅薯':'红薯', '鹵':'卤', '瀨':'濑', '腎':'肾', '幹':'干', '龍':'龙', '蘭':'兰','雲':'云','遼':'辽','內':'内',
  '豬腳':'猪脚', '滷':'卤', '醬':'酱', '蘿蔔':'萝卜', '乾拌':'干拌',
  '貴':'贵', '廣':'广', '東':'东', '陝':'陕', '貢':'贡', '賀':'贺', '紅':'红', '寧':'宁', '蘇':'苏',
  '劍':'剑', '黃':'黄', '腦':'脑', '鮮':'鲜', '蝦':'虾', '鴨':'鸭', '蔥':'葱', '馬':'马', '蓮':'莲',
  '螺絲': '螺蛳', '螺螄': '螺蛳', '螺丝': '螺蛳', '澱粉': '淀粉', '粿條': '粿条',
  '雲南': '云南', '天津市':'天津', '廣西': '广西', '廣東': '广东', '臺': '台',
  '臺灣': '台湾', '線': '线', '雞': '鸡', '湯': '汤', '魚': '鱼', '麵': '面', '涼': '凉',
  '絲': '丝', '豬': '猪', '腸': '肠', '捲': '卷', '燒': '烧', '灣': '湾', '條': '条',
  '長': '长', '慶': '庆', '澳門': '澳门', '薯仔': '马铃薯', '土豆': '马铃薯',
  '縣': '县', '賓': '宾', '欽': '钦', '陽': '阳', '楊': '杨', '雙': '双',
  '壇': '坛', '撈': '捞', '羅': '罗', '鹹': '咸', '燙': '烫', '筍': '笋', 'á': 'a',
  '靈': '灵', '壽': '寿', '壩': '坝', '園': '园', '蘆': '芦', '頭': '头',
  '洋芋': '马铃薯', '地瓜': '红薯', '红苕': '红薯', '番薯': '红薯',
}
const replaceVariants = new RegExp(Object.keys(variants).join('|'), 'g')
const normalize = (s: string) => simplify(s.toLowerCase()).replace(replaceVariants, match => variants[match])
  .replace(/壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '')
  .replace(/[·，,、\s]+/g, ' ').trim()
const riceNoodleFamilies = new Set(['米粉','米线','河粉与粿条','粉干与排粉','卷粉与肠粉','濑粉','饵丝与米苔目'])
const index = new Map(dishes.map(d => {
  const name = normalize(d.name)
  const places = new Set([d.province, ...d.place.split('·')].map(normalize))
  const aliases = d.aliases.map(normalize)
  const relations = counterparts(d).map(({connection})=>normalize(connection.relation))
  const riceNoodles = d.base==='大米' && riceNoodleFamilies.has(d.family)
  // 旱藕 and 芭蕉芋 refer to the same plant. Search all local styles without
  // assigning the same route alias to six different records.
  const canna = d.base==='芭蕉芋' ? '旱藕粉丝 芭蕉芋粉丝' : ''
  const text = [...places, name, ...aliases, ...relations, canna, ...d.ingredients.map(normalize),
    normalize(d.base), normalize(d.family), d.taste, d.method, normalize(d.description)].join(' ')
  const vessel=normalize(vesselKeywords(servingFor(d)))
  return [d, { name, aliases, places, riceNoodles, text, vessel }]
}))

// Match the longest recorded place first. 市 belongs to some names (沙市、
// 津市、吉林市) and is an optional administrative suffix for others.
const placeNames = [...new Set([...index.values()].flatMap(hit=>[...hit.places]))]
  .sort((a,b)=>b.length-a.length)

// Latin queries use a second, language-independent index. Normalize accents
// and spaces so “Guìlín mǐfěn”, “gui lin mi fen” and “guilinmifen” agree.
const latin = (s:string)=>s.toLowerCase().replace(/[üǖǘǚǜ]/g,'v')
  .normalize('NFD').replace(/[\u0300-\u036f'’‘“”]/g,'').replace(/[^a-z0-9\u3400-\u9fff]+/g,' ').trim()
const compact = (s:string)=>latin(s).replaceAll(' ','')
const py = (s:string)=>(roman[s]??s).replaceAll(' ','')
const englishPlaces=new Map<string,Set<string>>()
function nameTokens(n:string) {
  const fields = [placeNamesEn[n],n]
  if(n!=='陕西')fields.push(py(n))
  return fields.flatMap(s=>[latin(s),compact(s)])
}
for (const name of Object.keys(placeNamesEn)){
  for(const token of nameTokens(name)){
    if(!englishPlaces.has(token))englishPlaces.set(token,new Set())
    englishPlaces.get(token)!.add(name)
  }
}
const west = new Map(dishes.map(d=>{
  const details=profiles[d.name]
  const names=[details.title,details.short||'',d.name,...d.aliases]
  const headings=names.map(compact).filter(Boolean)
  const aliases=[...d.aliases.map(py),...d.aliases.map(compact)]
  const locations=[d.province,...d.place.split('·')]
  const regions=locations.flatMap(nameTokens)
  const fields=[d.base,d.family,d.method,d.taste,...d.ingredients]
  const letters=py(d.name)
  const other=[d.name,...d.aliases].map(s=>roman[s]??s)
  const relation=counterparts(d).some(x=>x.connection.relation==='桂林老四样')?'guilin four classics':''
  const bag=[...headings,...other,letters,...names,...aliases,...regions,...fields,...fields.map(n=>words[n]),
    ...fields.map(py),relation,details.about,index.get(d)!.text].map(latin).join(' ')
  return [d,{headings,letters,aliases,locations,regions,bag}]
}))
// Resolve only exact route names. A search substring should never turn into
// an unrelated dish or jump to a city in another province.
export function resolveAddress(raw:string):string {
  if(!raw || byName.has(raw))return raw
  const parts=raw.split('/')
  if(parts.length>2 || parts.some(p=>!p.trim()))return ''
  const name=normalize(parts[0])
  if(parts.length===1 && (name==='全国'||name==='china'))return '全国'
  const match=(s:string,key:string)=>s===key||nameTokens(key).includes(latin(s))
  const province=provinces.find(p=>match(name,p))
  if(province && parts.length===2){
    const name=normalize(parts[1])
    const found=dishes.find(d=>d.province===province&&match(name,cityOf(d)))
    return found?province+'/'+cityOf(found):''
  }
  if(parts.length>1)return ''
  if(province)return province
  const key=compact(name)
  if(!key)return ''
  const hit=dishes.find(d=>index.get(d)!.name===name) ??
    dishes.find(d=>index.get(d)!.aliases.includes(name)) ??
    dishes.find(d=>west.get(d)!.headings.includes(key)) ??
    dishes.find(d=>west.get(d)!.letters===key)
  return hit?.name??''
}
function multilingual(text:string,data:Dish[],includeVessel:boolean){
  const q=latin(text).replace(/([\u3400-\u9fff])([a-z])/g,'$1 $2').replace(/([a-z])([\u3400-\u9fff])/g,'$1 $2'),joined=compact(q)
  if(!q)return []
  const tokens=englishPlaces.has(joined)?[joined]:q.split(' ')
  return data.map(d=>{
    const hit=west.get(d)!
    if(hit.locations.some(loc=>hit.aliases.includes(joined.slice(loc.length)) && joined.startsWith(loc)))return {d,score:10800}
    if(hit.headings[0]===joined)return {d,score:12000}
    if(hit.letters===joined)return {d,score:11000}
    if(hit.headings.includes(joined))return {d,score:10000}
    if(hit.aliases.includes(joined))return {d,score:9900}
    const main=hit.letters.includes(joined) || hit.headings.some(s=>s.includes(joined))
    let score=main?200:0
    for (const part of tokens){
      const locations=englishPlaces.get(part)
      if(locations) {
        if(!hit.locations.some(n=>locations.has(n)))return {d,score:-1}
        score+=65
      }else if(hit.letters.includes(part)||hit.headings.some(n=>n.includes(part)))score+=40
      else if(hit.aliases.some(n=>n.includes(part))) score+=30
      else if(hit.bag.includes(part)) score+=8
      else if(includeVessel&&index.get(d)!.vessel.includes(part))score+=6
      else return {d,score:-1}
    }
    return {d,score}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.d)
}

export function search(text: string, data = dishes, includeVessel=true): Dish[] {
  const full = normalize(text)
  if (!full) return data
  if(/[a-z\u00c0-\u024f]/i.test(full))return multilingual(full,data,includeVessel)
  const province = provinces.find(p=>full.startsWith(p))
  const localName = province && full.slice(province.length).replace(/^[省市]?\s*/,'')
  const where = new Set<string>()
  const words: string[] = []
  for (let part of full.split(' ')) {
    while (part) {
      const place = placeNames.find(p=>part.startsWith(p))
      if (!place) break
      where.add(place)
      part = part.slice(place.length).replace(/^(?:(?:仫佬|瑶|苗|侗|壮|布依|哈尼|彝|白|傣|土家|回|藏|羌|蒙古|朝鲜)族)+(?:自治县|自治州)|^[省市县区]/,'')
    }
    if (part) words.push(part)
  }
  return data.map(d => {
    const hit = index.get(d)!
    // An exact alias can reference a neighbouring district or a street.
    if (full === hit.name) return { d, score: 10000 }
    if (hit.aliases.includes(full)) return { d, score: 9000 }
    if (province === d.province && localName) {
      if (hit.name === localName) return { d, score: 8000 }
      if (hit.aliases.includes(localName)) return { d, score: 7000 }
    }
    for (const p of where) if (!hit.places.has(p)) return { d, score: -1 }
    let score = 0
    for (const word of words) {
      if (where.size && word==='粉') continue
      // A place followed by 米粉 also finds local names such as 沙河粉.
      // The explicit family filter remains exact.
      if (where.size && word==='米粉' && hit.riceNoodles && !hit.text.includes(word)) {
        score += 5
        continue
      }
      if (!hit.text.includes(word)){
        if(includeVessel&&hit.vessel.includes(word)){score+=6;continue}
        return { d, score: -1 }
      }
      score += hit.name === word ? 100 : hit.aliases.includes(word) ? 95 :
        hit.name.startsWith(word) ? 70 : hit.name.includes(word) ? 55 : hit.places.has(word) ? 45 :
        hit.aliases.some(a => a.includes(word)) ? 35 : 10
    }
    return { d, score }
  }).filter(x => x.score >= 0).sort((a,b) => b.score - a.score).map(x => x.d)
}

// The five branches are independent queries. A dish is illustrated only once,
// even if the same two recipes have several attributes in common.
const showcase: Record<Facet, string[]> = {
  family: [],
  province: ['桂林米粉', '南宁老友粉', '钦州猪脚粉', '北海海鲜粉', '玉林牛巴粉'],
  base: ['南昌拌粉', '蒙自过桥米线', '沙河粉', '新疆炒米粉', '新竹米粉'],
  taste: ['重庆酸辣粉', '凯里酸汤粉', '岐山擀面皮', '丽江鸡豆凉粉'],
  method: ['南京鸭血粉丝汤', '花溪牛肉粉', '长沙米粉', '武汉糊汤粉', '抱罗粉'],
  ingredient: ['陵水酸粉', '柳州炒螺蛳粉', '都匀螺蛳粉', '铺前糟粕醋粉'],
}
export type Branch = { key: Facet, value: string, matches: Dish[], samples: Dish[] }

export function branches(root: Dish, pool: Dish[], slots: number[]) {
  const freq = new Map(buckets(pool, 'ingredient'))
  const best = root.name === '柳州螺蛳粉' && (freq.get('酸笋') || 0) > 1 ? '酸笋' :
    root.ingredients.find(x => (freq.get(x) ?? 0) >= 3 && x !== '水') ??
    root.ingredients.find(x => (freq.get(x) ?? 0) >= 2 && x !== '水') ?? root.ingredients[0]
  const result: Branch[] = keys.map(key => {
    const value = key === 'ingredient' ? best : root[key]
    return { key, value, matches: pool.filter(x => inFilter(x, { [key]: value })), samples: [] }
  })
  const used = new Set([root.name])
  const preferred = new Set(Object.values(showcase).flat())
  const uniqueArt = new Set([root.art])
  const direct = new Set(counterparts(root).map(x=>x.dish))
  const order = result.slice().sort((a,b) => a.matches.length - b.matches.length)
  for (let n = 0; n < Math.max(...slots); n++) {
    for (const b of order) {
      if (slots[keys.indexOf(b.key)] <= n) continue
      const score = (d: Dish) => {
        const chosen = showcase[b.key].indexOf(d.name)
        if (root.name === dishes[0].name && chosen >= 0) return 100 - chosen
        if (b.key==='province' && d===dishes[0] && !direct.size) return 100
        return (uniqueArt.has(d.art) ? 0 : 12) +
          (direct.has(d) && root!==dishes[0] ? (d.province===root.province && cityOf(d)===cityOf(root) ? 24 : 10) : 0) +
          (b.samples.some(x => x.province === d.province || cityOf(x) === cityOf(d)) ? 0 : 4) +
          (d.province !== root.province ? 3 : 0) +
          (preferred.has(d.name) ? (root.name === dishes[0].name ? -15 : 2) : 0) +
          (d.method === '制粉' ? 0 : 1)
      }
      let top = -Infinity
      let next: Dish | undefined
      for (const d of b.matches) {
        if (used.has(d.name)) continue
        const rank = score(d)
        if (rank > top) { top = rank; next = d }
      }
      if (next) { b.samples.push(next); used.add(next.name); uniqueArt.add(next.art) }
    }
  }
  return result
}

export const sourceHost = (s: Source) => s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
export const sourceKind = (s: Source) => {
  const host = sourceHost(s)
  if (host.endsWith('ihchina.cn')) return '中国非物质文化遗产网'
  if (host.endsWith('.gov.cn') || host.endsWith('.gov.tw') || host.endsWith('.gov.mo') || host.endsWith('.gov.hk')) return '政务资料'
  if (host.endsWith('gxnews.com.cn')) return '广西新闻网'
  if (host.endsWith('people.com.cn')) return '人民网 / 人民日报'
  if (host.endsWith('lccmx.cn')) return '商家介绍'
  if (host === 'epaper.guilinlife.com') return s.title.includes('晚报') ? '桂林晚报' : '桂林生活网 · 电子报'
  if (host.endsWith('.edu.mo') || host.endsWith('.edu.hk') || host.endsWith('.edu.cn')) return '院校资料'
  if (/^(epaper|paper)\./.test(host)) return '报刊'
  return host
}

// IDs are human-readable and stable when the order of records changes.
export function exportGraph(data = dishes) {
  type Vertex = { id: string, type: string, label: string, [k:string]: unknown }
  const nodes = new Map<string, Vertex>()
  const edges = new Map<string, { from: string, relation: string, to: string, description?: string }>()
  function node(type: string, label: string, code = label, more: Record<string,unknown> = {}) {
    const id = type + '/' + code
    if (!nodes.has(id)) nodes.set(id, { id, type, label, ...more })
    return id
  }
  function edge(from: string, relation: string, to: string) {
    edges.set([from,relation,to].join('|'), { from, relation, to })
  }
  for (const d of data) {
    const dish = node('粉食', d.name, d.name, { aliases: d.aliases, description: d.description, category: d.method === '制粉' ? '粉制品' : '地方吃法' })
    const province = node('省级地区', d.province)
    edge(province,'浏览分组',node('区域',areaOf(d.province)))
    let parent = province, code = d.province
    for (const place of d.place.split('·')) {
      if (place === d.province) continue
      code += '/' + place
      const child = node('地方', place, code)
      edge(child, '位于', parent)
      parent = child
    }
    edge(dish, '地方代表', parent)
    // A documented serving is a dish-specific example. Never export a
    // generic illustration or the viewer's temporary regional artwork.
    const v=servingFor(d)
    if(v.dish){
      edge(dish,'用碗资料',node('盛器',v.name,d.name,{
        category:vesselCategories[v.kind],kind:v.kind,shape:v.shape,description:v.note,
        ...(v.profile?{profile:v.profile}:{}),
        references:[v.url,v.photo,v.extra].filter(Boolean)
      }))
    }
    for (const key of [...keys,'family' as const]) {
      const label = facets[key].title
      const values = key === 'ingredient' ? d.ingredients : [d[key]]
      for (const v of values) edge(dish, label, key === 'province' ? province : node(label, v))
    }
    for (const id of d.sources) edge(dish, '参考资料', node('来源', sources[id].title, id, { url: sources[id].url }))
  }
  for (const { from, to, relation, description } of connections) {
    const a='粉食/'+from, b='粉食/'+to
    if (nodes.has(a) && nodes.has(b)) {
      edges.set([a,relation,b].join('|'),{ from:a, relation, to:b, description })
    }
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] }
}
