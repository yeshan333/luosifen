// Visit every record through the actual geographic index. Keeping the renderer
// in basic mode exercises the non-GPU path without allocating hundreds of scenes.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { headless } from '../scripts/chrome.mjs'
import { dishes, sources, byName, locationOf } from '../src/atlas.ts'
import service from '../data/servings.json' with {type:'json'}
import tableware from '../data/vessels.json' with {type:'json'}
import profiles from '../data/i18n/dishes.json' with {type:'json'}
import words from '../data/i18n/terms.json' with {type:'json'}
import scripts from '../data/i18n/scripts.json' with {type:'json'}

// Match the rendered text to the dictionaries directly, independently of the
// runtime translation helpers. The route and external sources stay canonical.
async function visit(browser,lang) {
  const en=lang==='en'
  const zh=text=>lang==='zh-TW' ? scripts.hant[text]??text : text
  const term=text=>en?words[text]:zh(text)
  const title=name=>en?profiles[name].title:zh(name)
  const place=d=>locationOf(d).split(' · ').map(p=>en?scripts.places[p]:zh(p)).join(' · ')
  const page=await browser.newPage({offline:true,viewport:{width:1152,height:780}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
  await page.goto(pathToFileURL(resolve('dist/index.html')).href+'?render=basic'+(lang==='zh-CN'?'':'&lang='+lang))
  await page.waitForSelector('html[data-renderer=basic]')
  assert.equal(await page.locator('html').getAttribute('lang'),lang)
  const nav=page.locator('header [data-act="catalog"]')
  await nav.click()
  await page.locator('.view-switch [data-act="index"]').click()
  const entries=page.locator('.place-index [data-act="choose"]')
  const names=await entries.evaluateAll(all=>all.map(e=>e.dataset.v))
  assert.deepEqual([...names].sort(),dishes.map(d=>d.name).sort())
  assert.deepEqual(await entries.allTextContents(),names.map(title))
  let visits=0
  for (const [i,name] of names.entries()) {
    if (i) await nav.click()
    const dish=byName.get(name)
    const entry=entries.nth(i)
    await entry.click({timeout:5000})
    const record=await page.evaluate(()=>{
      const find=selector=>document.querySelector(selector)
      const text=selector=>find(selector)?.textContent.trim()
      const details={
        root:find('#node-focus')?.dataset.v, title:text('#detail h1'), location:text('#detail .record-head button span'),
        original:text('#detail .original-name'),family:text('#detail .family'),
        metadata:[...document.querySelectorAll('#detail .metadata button')].map(b=>b.textContent),
        description:text('#detail .description'), link:decodeURIComponent(location.hash.substring(1)),
        ingredients:[...document.querySelectorAll('#detail .chips button')].map(b=>b.textContent),
      }
      find('#detail [data-act="sources"]').click()
      if (find('#modal').hidden) throw Error('资料弹窗未打开')
      const links=[...document.querySelectorAll('.source-list a')].map(a=>[a.querySelector('strong').textContent,a.getAttribute('href')])
      find('#modal [data-act="dismiss"]').click()
      // The same design notes and source link must be usable without WebGPU.
      find('#detail .vessel-link').click()
      if(find('#modal').hidden||!find('.vessel-info'))throw Error('兼容模式打不开碗款')
      const read=()=>[text('.dialog-title h2'),text('.vessel-info p'),
        ...[...document.querySelectorAll('.vessel-info a')].map(a=>a.getAttribute('href'))]
      const shop=read()
      find('.vessel-info [data-act="swap-vessel"][data-v="art"]').click()
      const vessel=read()
      find('.vessel-info [data-act="swap-vessel"][data-v="shop"]').click()
      if(JSON.stringify(read())!==JSON.stringify(shop))throw Error('日常用碗切回后丢失')
      find('#modal [data-act="dismiss"]').click()
      return {...details,links,vessel,shop}
    })
    const city=dish.place.split('·')[0]
    const key=dish.province!=='广西'?dish.province:
      dish.place==='桂林'&&dish.method==='干拌'?'桂林·卤粉':city
    const design=tableware.find(v=>v.area===key)
    const shapes={甜食:'teacup',热炒:'plate',蒸卷:'plate',烘烤:'plate',油炸:'plate',制粉:'plate',煎焖:'plate',蒸制:'plate',
      干拌:'roundwhite',凉拌:'roundwhite',拌食:'roundwhite'}
    const plain=name.includes('砂锅')?'claypot':name.includes('火锅')?'hotpot':
      name==='麻豆碗粿'?'roundwhite':shapes[dish.method]??'white'
    const daily=service.find(v=>v.dish===name)??service.find(v=>v.kind==='generic'&&v.shape===plain)
    assert.deepEqual(record,{
      shop:[en?daily.english:zh(daily.name),en?daily.about:zh(daily.note),...[daily.url,daily.photo,daily.extra].filter(Boolean)],
      vessel:[en?design.english:zh(design.name),en?design.about:zh(design.note),design.url],
      root:name, title:title(name), location:place(dish),description:en?profiles[name].about:zh(dish.description),link:name,
      original:en?name:undefined,family:term(dish.family),
      metadata:[dish.base,dish.method,dish.taste].map(term),
      ingredients:dish.ingredients.map(term),links:dish.sources.map(id=>[sources[id].title,sources[id].url]),
    },lang+' '+name)
    visits++
    if (visits%100===0) console.log(lang+' 已逐一查看 '+visits+' 条')
  }
  assert.equal(visits,dishes.length)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('✓ '+lang+' '+visits+' 个地域索引入口全部可点击，逐项核对图谱中心、档案、配料、地址、两类用碗与资料链接')
}
const browser=await headless()
try {
  const languages=['zh-CN','zh-TW','en']
  const selected=process.argv.length>2?process.argv.slice(2):languages
  for(const lang of selected)assert.ok(languages.includes(lang),lang)
  await Promise.all(selected.map(lang=>visit(browser,lang)))
} finally {
  await browser.close()
}
