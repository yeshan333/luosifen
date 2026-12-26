import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byName, counterparts, dishes, exportGraph, inFilter, resolveAddress, search, sources } from '../src/atlas.ts'
import { about, setLocale, traditional } from '../src/i18n.ts'
import { dishSlug } from '../src/share.ts'
import { previewColumns, previewIndex, previewRows, previews } from '../src/previews.ts'
import { servingFor, selectDesign } from '../src/vessels.ts'
import { art, detail } from '../src/content.ts'
import { makeFood } from '../src/food.ts'
import { porcelainBody } from '../src/turning.ts'
import { tileSurface } from '../src/serveware.ts'

const get=(name:string)=>{
  const dish=byName.get(name)
  assert.ok(dish,name)
  return dish
}

test('两地的同音叫法、港门两种粉和两处河口都能查回原来的地方',()=>{
  for(const [query,name] of Object.entries({
    粉拉馊:'南宁生榨米粉',粉拉嗖:'马山生榨粉',三鲜焖子:'大连三鲜焖子',港门酸粉:'崖州酸粉',港门粉:'港门粉',
    河口肠粉:'云浮河口肠粉','Hekou Rolls':'河口小卷粉','Yunfu Rolls':'云浮河口肠粉',
    陽新摺子粉:'阳新折子粉',乾江沙穀米:'乾江沙谷米',溫州豬臟粉:'温州猪脏粉'
  })){
    assert.equal(search(query)[0],get(name),query)
    assert.equal(resolveAddress(query),name,query)
  }
  assert.equal(traditional('龙冈米干'),'龍岡米干')
  assert.equal(traditional('温州猪脏粉'),'溫州豬臟粉')
  assert.equal(dishSlug(get('乾江沙谷米')),'qianjiangshagumi')
  assert.equal(dishSlug(get('川中呙凉粉')),'chuanzhongguoliangfen')
  assert.ok(!inFilter(get('陡沙河粉丝'),{family:'河粉与粿条'}))
  assert.ok(inFilter(get('陡沙河粉丝'),{family:'粉丝'}))
  setLocale('en')
  try{
    assert.match(about(get('澳门缅式鱼汤粉')),/fermented rice noodles/)
    assert.match(about(get('澳门缅式鱼汤粉')),/flat rice ribbons/)
  }finally{setLocale('zh-CN')}
})

test('旱藕与芭蕉芋两种叫法保留县乡差别，资料、对照和地区筛选能独立到达',()=>{
  const named=['大化旱藕粉','天峨旱藕粉丝','都安旱藕粉丝','平果芭蕉芋粉','武鸣灵马旱藕粉','天等五彩旱藕粉'].map(get)
  for(const q of ['旱藕粉丝','芭蕉芋粉丝','廣西 旱藕粉絲']){
    const hits=search(q)
    for(const dish of named)assert.ok(hits.includes(dish),dish.name)
    assert.ok(!hits.includes(get('贵港藕粉')))
  }
  assert.deepEqual(search('平果 旱藕粉丝'),[get('平果芭蕉芋粉')])
  assert.equal(search('广西河池市南丹县罗富干粉')[0],get('罗富干粉'))
  assert.equal(search('广西北海市合浦县乾江沙谷米')[0],get('乾江沙谷米'))
  const cut=get('罗城干切粉')
  const filtered=get('罗城滤粉')
  const comparison=counterparts(cut).find(o=>o.dish===filtered)
  assert.match(comparison!.connection.description,/刀.*筛/)
  const sub=exportGraph([cut,filtered])
  assert.ok(sub.edges.some(e=>e.from==='粉食/罗城干切粉'&&e.relation==='同县对照'&&e.to==='粉食/罗城滤粉'))
})

test('资料札记链接逐一落在实际章节，标出原站入口',()=>{
  const notes=readFileSync('docs/field-notes.md','utf8')
  const sections=new Map(notes.split(/^## /mu).slice(1).map(s=>[s.split('\n')[0],s]))
  const linked=new Set<string>()
  for(const info of Object.values(sources)){
    const url=new URL(info.url)
    if(!url.pathname.endsWith('/docs/field-notes.md'))continue
    const title=decodeURIComponent(url.hash.slice(1))
    const entry=sections.get(title)
    assert.ok(entry,info.title)
    assert.match(entry,/\]\(http:\/\//)
    linked.add(title)
  }
  assert.deepEqual(linked,new Set(sections.keys()))
  assert.ok(linked.has('成团干切粉')&&linked.has('讷河鲁民村手工粉条'))
})

test('模型缩略图的格位与用碗记录分开，切换风物创作不伪造出处',()=>{
  const used=new Set<number>()
  for(const d of previews){
    const i=previewIndex(d)!
    assert.ok(i>=0&&i<previewColumns*previewRows)
    assert.equal(previews[i],d)
    assert.ok(!used.has(i))
    used.add(i)
    assert.equal(servingFor(d).kind,'generic',d.name)
    assert.match(art(d),/preview-photo/)
    assert.match(detail(d,new Set(),[]),/cover special served-photo preview-photo/)
  }
  const grains=get('乾江沙谷米')
  assert.ok(used.has(previewIndex(grains)!))
  assert.equal(previewIndex(get('雨露瓦片凉粉')),undefined)
  const subset=exportGraph([grains,get('昆明罐罐米线')])
  assert.deepEqual(subset.nodes.filter(s=>s.type==='盛器').map(s=>s.label),['昆明粗陶罐'])
  selectDesign(grains.name,true)
  try{
    assert.equal(previewIndex(grains),undefined)
    assert.doesNotMatch(art(grains),/preview-photo/)
  }finally{selectDesign(grains.name,false)}
  assert.ok(used.has(previewIndex(grains)!))
  assert.equal(previews.length,dishes.filter(d=>previewIndex(d)!==undefined).length)
})

test('弧瓦向两边抬升，凉粉贴合瓦面，粗陶罐有收口，侨港用煲仔砂锅',()=>{
  const jelly=get('雨露瓦片凉粉')
  assert.equal(servingFor(jelly).shape,'tile')
  assert.equal(servingFor(get('侨港疍家煲仔粉')).shape,'claypot')
  const jar=servingFor(get('昆明罐罐米线'))
  assert.equal(jar.shape,'jar')
  for(const fine of [true,false]){
    const tile=porcelainBody(fine,servingFor(jelly)),clayJar=porcelainBody(fine,jar)
    const mesh=makeFood(jelly,fine).geometry
    const t=tile.getAttribute('position'),p=mesh.getAttribute('position'),b=clayJar.getAttribute('position')
    let edge=-1,middle=-1,lip=0,belly=0
    for(let i=0;i<t.count;i++){
      if(Math.abs(t.getZ(i))>.72)edge=Math.max(edge,t.getY(i))
      if(Math.abs(t.getZ(i))<.01)middle=Math.max(middle,t.getY(i))
    }
    assert.ok(edge>middle+.13)
    const contacts=[0,0,0]
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),distance=p.getY(i)-tileSurface(z)
      assert.ok(distance>-.031,'凉粉穿透弧瓦')
      if(distance<.017)contacts[Math.round(z/.389)+1]++
    }
    assert.ok(contacts.every(n=>n>0))
    for(let i=0;i<b.count;i++){
      const r=Math.hypot(b.getX(i),b.getZ(i))
      if(b.getY(i)>.04)lip=Math.max(lip,r)
      if(b.getY(i)<-.17)belly=Math.max(belly,r)
    }
    assert.ok(belly>lip+.03)
    tile.dispose()
    clayJar.dispose()
    mesh.dispose()
  }
})
