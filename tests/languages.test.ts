import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dishes, provinces, sources, connections, byName, resolveAddress, search, exportGraph, inFilter, branches } from '../src/atlas.ts'
import { localizedGraph } from '../src/graph-export.ts'
import { about, cityLabel, profiles, pairNotes, paired, parseLocale, setLocale, t, term, titleOf, traditional, roman } from '../src/i18n.ts'
import { comparison } from '../src/compare.ts'
import { catalogue, detail, relation, sourceList, shell } from '../src/content.ts'
import messages from '../data/i18n/messages.json' with {type:'json'}

const han=/[\u3400-\u9fff]/
const visible=(s:string)=>s.replace(/<[^>]+>/g,' ').replaceAll('&amp;','&').replaceAll('&quot;','"').replace(/\s+/g,' ').trim()

test('语言标记及模板的可替换参数，英文单复数，繁体地名、乾湿与製粉',()=>{
  for(const lang of ['en','en-AU','en_US','EN'])assert.equal(parseLocale(lang),'en')
  for(const lang of ['zh-Hant','zh-TW','zh-HK','zh-MO','zh_Hant_TW'])assert.equal(parseLocale(lang),'zh-TW')
  for(const lang of ['zh','zh-CN','zh-hans','zh-Hans-CN','zh-SG'])assert.equal(parseLocale(lang),'zh-CN')
  for(const lang of [null,'xx','zh-xx','es','engineering','',undefined])assert.equal(parseLocale(lang),undefined)
  const fields=(s:string)=>[...s.matchAll(/\{\w+\}/g)].map(m=>m[0]).sort()
  for(const [key,value] of Object.entries(messages)){
    assert.ok(value.trim().length,key)
    assert.deepEqual(fields(key),fields(value),key)
  }
  setLocale('en')
  assert.equal(t('匹配到 {n} 条',{n:1}),'1 match')
  assert.equal(t('{n} 条记录',{n:0}),'0 entries')
  assert.equal(t('{n} 份资料',{n:1}),'1 source')
  assert.doesNotMatch(visible(shell()).replace('简体中文','').replace('繁體中文',''),han)
  setLocale('zh-TW')
  assert.equal(titleOf(dishes[0]),'柳州螺螄粉')
  assert.equal(term('制粉'),'製粉')
  assert.equal(term('干拌'),'乾拌')
  assert.equal(traditional('中渡干切粉'),'中渡乾切粉')
  assert.equal(traditional('余干'),'餘干')
  assert.equal(traditional('凯里'),'凱里')
  for(const name of ['埔里','埔里炒米粉','埔里米粉','里松','里松蕨粉','台州','新余','大余']){
    assert.equal(traditional(name),name)
  }
  assert.equal(cityLabel(byName.get('里松蕨粉')!),'廣西 · 賀州 · 八步 · 里松')
  assert.equal(cityLabel(byName.get('埔里炒米粉')!),'臺灣 · 南投 · 埔里')
  assert.equal(titleOf(byName.get('里松蕨粉')!),'里松蕨粉')
  assert.match(about(byName.get('埔里炒米粉')!),/埔里/)
  assert.match(about(byName.get('蒙自过桥米线')!),/湯面/)
  assert.match(about(byName.get('龙州桄榔粉')!),/樹幹/)
  setLocale('zh-CN')
})

test('每条档案的繁体名、别称、完整拼音、英文全名与短名精确命中，组合检索保留地区限制',()=>{
  assert.equal(dishes.length,Object.keys(profiles).length)
  assert.equal(new Set(Object.values(profiles).map(d=>d.title)).size,dishes.length)
  assert.equal(new Set(Object.values(profiles).map(d=>d.about)).size,dishes.length)
  for(const d of dishes){
    const profile=profiles[d.name]
    assert.ok(profile,d.name)
    for(const q of new Set([traditional(d.name),...d.aliases.map(traditional),roman[d.name],profile.title,profile.short??profile.title])){
      assert.ok(q,d.name)
      assert.equal(search(q)[0]?.name,d.name,q)
      assert.equal(resolveAddress(q),d.name,q)
    }
  }
  for(const q of ['liuzhouluosifen','Liǔzhōu Luósīfěn','螺螄粉','Guangxi 柳州 pickled bamboo','Guangxi 柳州 酸筍'])assert.equal(search(q)[0],dishes[0],q)
  for(const q of ['Guilin Rice Noodles','Guìlín mǐfěn','gui lin mi fen'])assert.equal(search(q)[0]?.name,'桂林米粉',q)
  assert.equal(search('Guilin four classics').length,4)
  assert.equal(resolveAddress('廣西/南寧'),'广西/南宁')
  assert.equal(resolveAddress('Guangxi/Liuzhou'),'广西/柳州')
  assert.equal(resolveAddress('guangxi/Guilin'),'广西/桂林')
  assert.equal(resolveAddress('Guangdong/Liuzhou'),'')
  assert.equal(resolveAddress('Guangxi/'),'')
  assert.equal(resolveAddress('全國'),'全国')
  assert.equal(resolveAddress('guilin rice'),'')
  for(const [input,region] of [['Guangxi','广西'],['Shaanxi','陕西'],['Shanxi','山西'],['Hong Kong','香港'],['Macao','澳门']]){
    const hits=search(input)
    assert.deepEqual(new Set(hits),new Set(dishes.filter(d=>d.province===region)),input)
  }
  assert.ok(search('luosifen',dishes.filter(d=>inFilter(d,{province:'广西'}))).every(d=>d.province==='广西'))
  assert.deepEqual(search('luosifen',dishes.filter(d=>d.province==='河北')),[])
})

test('全部档案、地域索引、配料和对照说明能切换语言，链接仍用原始名称及出处',()=>{
  setLocale('en')
  const saved=new Set<string>()
  for(const d of dishes){
    for(const value of [titleOf(d),titleOf(d,true),about(d),cityLabel(d),...[d.taste,d.family,d.method,d.base,...d.ingredients].map(term)]) {
      assert.ok(value&&value.trim().length,d.name)
      assert.doesNotMatch(value,han,d.name)
      assert.doesNotMatch(value,/undefined|null|\{\w+\}/i,d.name)
    }
    assert.ok(about(d).length>40,d.name)
    const markup=detail(d,saved,[])
    assert.ok(markup.includes('data-v="'+d.name+'"') && visible(markup).includes(titleOf(d)),d.name)
    const sourcesHTML=sourceList(d,false)
    for(const id of d.sources)assert.ok(sourcesHTML.includes(sources[id].url.replaceAll('&','&amp;')),d.name)
  }
  for(const indexed of [true,false])assert.doesNotMatch(visible(catalogue(dishes,{},saved,'',dishes.length,false,dishes,indexed)),han)
  for(const b of branches(dishes[0],dishes,[1,1,1,1,1]))assert.doesNotMatch(visible(relation(b,dishes[0],true,b.matches.length)),han)
  assert.equal(Object.keys(pairNotes).length,connections.length)
  for(const c of connections){
    const a=byName.get(c.from)!,b=byName.get(c.to)!
    const note=paired(c)
    assert.ok(note&&note.trim().length>30,c.from)
    assert.doesNotMatch(note,han)
    assert.ok(visible(comparison(a,b,[])).includes(note),c.from)
    assert.ok(visible(comparison(b,a,[])).includes(note),c.to)
  }
  assert.doesNotMatch(visible(comparison(dishes[0],byName.get('长安滤粉')!,[])),han)
  setLocale('zh-CN')
})

test('三份导出逐项复用节点和边的标识，翻译正文、标签和对照，资料保留原文及网址',()=>{
  const source=exportGraph()
  assert.equal(source.nodes.filter(n=>n.type==='省级地区').length,provinces.length)
  for(const lang of ['en','zh-TW'] as const){
    const graph=localizedGraph(lang,source)
    setLocale(lang)
    assert.deepEqual(graph.nodes.map(n=>n.id),source.nodes.map(n=>n.id))
    assert.deepEqual(graph.edges.map(e=>[e.from,e.relation,e.to]),source.edges.map(e=>[e.from,e.relation,e.to]))
    for(const [i,n] of graph.nodes.entries()){
      const raw=source.nodes[i]
      assert.ok(n.label && n.typeLabel,raw.id)
      if(raw.type==='来源'){
        assert.equal(n.label,raw.label)
        assert.equal(n.url,raw.url)
      }else if(lang==='en')assert.doesNotMatch(n.label+n.typeLabel,han)
      if(raw.type==='粉食'){
        assert.equal(n.label,titleOf(byName.get(raw.label)!))
        assert.equal(n.description,about(byName.get(raw.label)!))
      }
    }
    for(const [i,edge] of graph.edges.entries()){
      assert.ok(edge.relationLabel)
      if(lang==='en')assert.doesNotMatch(edge.relationLabel,han)
      if(source.edges[i].description){
        assert.ok(edge.description,edge.from)
        if(lang==='en')assert.doesNotMatch(edge.description,han)
        else assert.equal(edge.description,traditional(source.edges[i].description!))
      }
    }
  }
  setLocale('zh-CN')
})
