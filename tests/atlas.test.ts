import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import {
  areaOf, branches, buckets, byName, cityOf, connections, counterparts, dishes, exportGraph,
  facets, groups, inFilter, keys, locationOf, provinces, regionalMix, search, sources,
} from '../src/atlas.ts'
import { compareResults, comparison, recommendations } from '../src/compare.ts'
import { sourceList } from '../src/content.ts'

const gx = dishes.filter(d=>d.province==='广西')
const local = (name:string) => { const d=byName.get(name); assert.ok(d, name); return d }

test('全国各省级地区均可进入，广西的 14 市都有具体记录',()=>{
  const expected = '北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆 台湾 香港 澳门'.split(' ')
  const cities = '南宁 柳州 桂林 梧州 北海 防城港 钦州 贵港 玉林 百色 贺州 河池 来宾 崇左'.split(' ')
  assert.equal(provinces.length,expected.length)
  assert.deepEqual(new Set(provinces),new Set(expected))
  assert.deepEqual(new Set(dishes.map(d=>d.province)), new Set(expected))
  assert.deepEqual(new Set(gx.map(cityOf)),new Set(cities))
  for (const p of expected) {
    const all=dishes.filter(d=>inFilter(d,{province:p}))
    assert.ok(all.length, p)
    assert.ok(groups[areaOf(p) as keyof typeof groups].includes(p))
    for(const [city,n] of buckets(all,'city')) {
      assert.equal(dishes.filter(d=>inFilter(d,{province:p,city})).length,n,city)
    }
  }
  assert.ok(gx.length>=100)
  assert.equal(buckets(gx,'city').reduce((n,[,v])=>n+v,0),gx.length)
  assert.equal(locationOf(local('澳门炒米')),'澳门')
  assert.equal(locationOf(local('开山红薯粉')),'广西 · 贺州 · 八步 · 开山')
})

test('条目内容、插画和引用完整，别名不另立记录',()=>{
  assert.equal(dishes.length,byName.size)
  assert.equal(new Set(dishes.map(d=>d.description)).size,dishes.length)
  const cited=new Set<string>(), urls=new Set<string>()
  for (const d of dishes) {
    for (const value of [d.name,d.place,d.family,d.base,d.method,d.taste,d.description,...d.aliases,...d.ingredients]) {
      assert.ok(value && value===value.trim(),d.name)
      assert.doesNotMatch(value,/[<>"$]|TODO|待补|暂无|turn\d+search/i,d.name)
    }
    assert.ok(d.description.length>=20,d.name)
    assert.ok(d.ingredients.length>0 && d.sources.length>0,d.name)
    for (const list of [d.ingredients,d.aliases,d.sources]) assert.equal(list.length,new Set(list).size,d.name)
    for (const name of d.aliases) assert.equal(byName.has(name),false,name)
    for (const source of d.sources) {
      assert.ok(sources[source],d.name+' '+source)
      cited.add(source)
    }
    assert.ok(Number.isInteger(d.art) && d.art>=0 && d.art<45,d.name)
  }
  for(let n=1;n<=5;n++) assert.equal(readFileSync('assets/bowls-'+n+'.webp').subarray(8,12).toString(),'WEBP')
  assert.deepEqual(cited,new Set(Object.keys(sources)))
  for(const [id,{url,title}] of Object.entries(sources)) {
    const u=new URL(url)
    assert.equal(u.protocol,'https:',id)
    assert.ok(u.hostname.includes('.') && !u.username && !u.password,id)
    assert.ok(!urls.has(url),'重复链接 '+id)
    urls.add(url)
    assert.ok(title.trim() && !/^(首页|特色店|PowerPoint|项目背景|ICS |#)|turn\d+search/.test(title),id+' '+title)
  }
  assert.ok(local('柳州螺蛳粉').sources.some(id=>sources[id].url.includes('ihchina.cn')))
  assert.ok(local('桂林米粉').sources.some(id=>sources[id].url.includes('ihchina.cn')))
})

test('所有标题和别名优先命中，区划与多个关键词可组合',()=>{
  for(const d of dishes) {
    for (const query of [d.name, ...d.aliases]) assert.equal(search(query)[0]?.name,d.name,query)
  }
  for(const query of ['螺丝粉','螺螄粉','柳州市螺蛳粉','廣西 柳州 酸笋 花生 螺蛳'])
    assert.equal(search(query)[0]?.name,'柳州螺蛳粉',query)
  assert.equal(search('廣西壯族自治區 桂林米粉')[0]?.name,'桂林米粉')
  assert.equal(search('雲南過橋米線')[0]?.name,'蒙自过桥米线')
  assert.equal(search('广西壮族自治区桂林市米粉')[0]?.name,'桂林米粉')
  assert.equal(search('常德米粉')[0]?.name,'常德米粉')
  assert.equal(search('津市牛肉米粉')[0]?.name,'津市牛肉粉')
  assert.equal(search('剪刀粉')[0]?.name,'思旺桥头粉')
  assert.equal(search('澳门炒米',gx).length,0)
  assert.equal(search('广西 柳州 不存在的食材').length,0)
  assert.equal(search('   ',gx),gx)
  assert.ok(search('地瓜').includes(local('开山红薯粉')))
  assert.ok(search('土豆粉').includes(local('郑州砂锅土豆粉')))
  assert.equal(search('津市')[0]?.name,'津市牛肉粉')
  assert.equal(local('黔江绿豆粉').base,'大米')
  assert.ok(inFilter(local('黔江绿豆粉'),{ingredient:'绿豆'}))
  assert.equal(local('黄岩绿豆面').base,'红薯')
  assert.equal(local('白家肥肠粉').family,'粉条与宽粉')
})

test('图面示例是真实关联的子集，不重复展示，也不突破用户筛选',()=>{
  const slots=[3,2,2,3,2]
  for(const root of dishes) {
    for(const pool of [dishes, dishes.filter(d=>d.province===root.province)]) {
      const list=branches(root,pool,slots)
      assert.deepEqual(list.map(b=>b.key),keys)
      const seen=new Set([root.name])
      list.forEach(({key,value,matches,samples},i)=>{
        const expected=pool.filter(d=>key==='ingredient'?d.ingredients.includes(value):d[key]===value)
        assert.deepEqual(matches.map(d=>d.name),expected.map(d=>d.name),root.name+' '+key)
        assert.ok(matches.includes(root))
        assert.ok(samples.length<=slots[i])
        for (const d of samples) {
          assert.ok(matches.includes(d))
          assert.ok(!seen.has(d.name),d.name)
          seen.add(d.name)
        }
      })
    }
  }
  const root=local('柳州螺蛳粉')
  assert.equal(branches(root,dishes,slots).find(b=>b.key==='ingredient')?.value,'酸笋')
  assert.ok(branches(root,[root],slots).every(b=>b.samples.length===0 && b.matches.length===1))
  assert.equal(new Set(regionalMix(dishes,'province').slice(0,37).map(d=>d.province)).size,34)
  assert.equal(new Set(regionalMix(gx,'city').slice(0,17).map(cityOf)).size,14)
})

test('地域词必须命中档案归属，地名与粉名连写，市县后缀和完整别称均可查',()=>{
  for (const province of provinces) {
    const localRecords=dishes.filter(d=>d.province===province)
    assert.deepEqual(search(province),localRecords,province)
    assert.deepEqual(search(province+'粉').map(d=>d.name).sort(),localRecords.map(d=>d.name).sort(),province)
  }
  for (const [city] of buckets(gx,'city')) {
    const names=gx.filter(d=>cityOf(d)===city).map(d=>d.name).sort()
    assert.deepEqual(search('广西'+city+'市').map(d=>d.name).sort(),names,city)
  }
  for (const d of dishes) {
    for(const title of [d.name,...d.aliases]) assert.equal(search(d.province+title)[0],d,d.province+title)
  }
  assert.equal(search('广西融水滤粉')[0],local('长安滤粉'))
  assert.equal(search('广西壮族自治区河池市罗城仫佬族自治县滤粉')[0],local('罗城滤粉'))
  assert.equal(search('廣西壯族自治區南寧市賓陽縣酸粉')[0],local('宾阳酸粉'))
  assert.equal(search('广东中山粉饺').length,0)
  assert.equal(search('中山粉饺')[0],local('南宁粉饺'))
  assert.equal(search('八仙粉')[0],local('南宁八珍粉'))
  assert.equal(search('Sopa de Lacassa')[0],local('澳门咸虾米粉汤'))
  assert.equal(search('沙市米粉')[0],local('沙市牛肉米粉'))
  assert.deepEqual(search('吉林市'),[local('吉林煎粉')])
  assert.deepEqual(search('天津市'),search('天津'))
  assert.ok(search('南宁米粉').includes(local('南宁老友粉')))
  assert.ok(search('柳州米粉').includes(local('长安滤粉')))
  assert.ok(search('广州米粉').includes(local('沙河粉')))
  assert.equal(inFilter(local('沙河粉'),{family:'米粉'}),false)
  assert.ok(!search('广西粉').includes(local('榕江卷粉')))
})

test('图数据可以从粉食追溯到行政区、属性、配料、资料和直接对照',()=>{
  const {nodes,edges}=exportGraph()
  const ids=new Set(nodes.map(n=>n.id))
  assert.equal(ids.size,nodes.length)
  const relations=new Set(edges.map(e=>[e.from,e.relation,e.to].join('|')))
  assert.equal(edges.length,relations.size)
  const linked = (from:string,rel:string,to:string)=>assert.ok(relations.has([from,rel,to].join('|')),[from,rel,to].join(' '))
  for (const e of edges) assert.ok(ids.has(e.from) && ids.has(e.to), JSON.stringify(e))
  for (const d of dishes) {
    const key='粉食/'+d.name
    let parent='省级地区/'+d.province,code=d.province
    for(const part of d.place.split('·').filter(p=>p!==d.province)) {
      code+='/'+part
      linked('地方/'+code,'位于',parent)
      parent='地方/'+code
    }
    linked(key,'地方代表',parent)
    linked(key,'地域','省级地区/'+d.province)
    linked('省级地区/'+d.province,'浏览分组','区域/'+areaOf(d.province))
    for(const facet of ['family','base','taste','method'] as const) {
      const label=facets[facet].title
      linked(key,label,label+'/'+d[facet])
    }
    for (const i of d.ingredients) linked(key,'配料','配料/'+i)
    for (const id of d.sources) linked(key,'参考资料','来源/'+id)
  }
  const pairs=new Set()
  for(const c of connections) {
    const a=local(c.from),b=local(c.to)
    assert.notEqual(a,b)
    const id=[c.from,c.to].sort().join('/')
    assert.ok(!pairs.has(id),id)
    pairs.add(id)
    linked('粉食/'+a.name,c.relation,'粉食/'+b.name)
    assert.ok(counterparts(b).some(x=>x.dish===a && x.connection.description===c.description))
    assert.ok(comparison(b,a,[]).includes(c.description))
  }
  const sub=exportGraph([local('福州捞化')])
  assert.ok(!sub.edges.some(edge=>edge.from.startsWith('粉食/') && edge.to.startsWith('粉食/')))
  assert.equal(sub.nodes.filter(n=>n.type==='粉食').length,1)
})

test('对照、出处与兼容模式分别提供可操作选项',()=>{
  const first=local('柳州螺蛳粉')
  const choices=recommendations(first,[])
  assert.equal(choices[0].name,'桂林米粉')
  assert.ok(!choices.includes(first))
  assert.match(compareResults('闽清',first,choices),/闽清泥鳅灴粉干/)
  assert.doesNotMatch(compareResults('螺蛳粉',first,choices),/data-v="柳州螺蛳粉"/)
  assert.match(sourceList(first,false),/href="https:\/\/www.ihchina.cn\//)
  assert.match(sourceList(first,true),/data-act="copy"/)
  assert.doesNotMatch(sourceList(first,true),/<a /)
})

test('桂林老四样逐对可查，不把后来出现的三鲜煮粉计入传统四种',()=>{
  const four = ['桂林米粉','桂林牛腩粉','桂林马肉粉','桂林原汤粉']
  for (const query of ['老四样','桂林老四样','桂林 老四样']) {
    assert.deepEqual(search(query).map(d=>d.name).sort(),[...four].sort())
  }
  for (const name of four) {
    const others=counterparts(local(name)).filter(p=>p.connection.relation==='桂林老四样')
    assert.equal(others.length,3)
    assert.deepEqual(new Set(others.map(p=>p.dish.name)),new Set(four.filter(d=>d!==name)))
  }
  assert.equal(search('桂林三鲜粉')[0],local('桂林三鲜煮粉'))
})
