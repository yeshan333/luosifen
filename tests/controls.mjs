// Check complete control and text bounds in the actual offline app. A centre
// hit test alone misses a focus outline or a label crossing into its neighbour.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {headless} from '../scripts/chrome.mjs'
import {dishes,keys} from '../src/atlas.ts'

const file=pathToFileURL(resolve('dist/index.html')).href
const browser=await headless()
const screens=[[1440,900],[320,480],[320,568],[375,667],[390,844],[455,320],[460,320],
  [539,320],[540,480],[626,510],[799,360],[800,380],[800,600],[1024,768]]
const cases=[
  ['柳州螺蛳粉','zh-CN',6],['柳州螺蛳粉','zh-TW',6],
  ['融水刮盆粉','en',1],['江州卷筒粉','en',6],['筠连水粉','en',4]
]
const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
const ready=()=>page.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
})
const resize=async([width,height])=>{await page.setViewportSize({width,height});await ready()}
const click=selector=>page.locator(selector).first().click()

async function inspectControls({count,filtered=false,pinsOnly=false}){
  const $=selector=>document.querySelector(selector)
  const visible=selector=>[...document.querySelectorAll(selector)].filter(e=>e.offsetWidth&&e.offsetHeight)
  const rect=e=>e.getBoundingClientRect()
  const name=e=>e.id||e.dataset.act||e.innerText
  const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5
  const contains=(a,b)=>a.top<=b.top+.5&&a.bottom>=b.bottom-.5&&a.left<=b.left+.5&&a.right>=b.right-.5
  const check=(ok,msg)=>{if(!ok)throw Error(innerWidth+'×'+innerHeight+' '+location.search+' '+decodeURIComponent(location.hash)+' '+msg)}
  const screen={left:0,top:0,right:innerWidth,bottom:innerHeight}
  function focusGroup(selector,items){
    const group=$(selector), children=visible(items)
    check(children.length>1,selector+' 未显示')
    for(const el of children){
      if(!el.matches('button:enabled'))continue
      el.focus({preventScroll:true})
      const css=getComputedStyle(el),r=rect(el),width=parseFloat(css.outlineWidth)
      check(el.matches(':focus-visible')&&width>=1&&css.outlineStyle!=='none',name(el)+' 无键盘焦点框')
      const extra=Math.max(0,width+parseFloat(css.outlineOffset))
      const ring={left:r.left-extra,top:r.top-extra,right:r.right+extra,bottom:r.bottom+extra}
      for(const other of children)if(other!==el)check(!intersects(ring,rect(other)),name(el)+' 焦点框压到 '+name(other))
      check(contains(screen,ring)&&contains(rect(group),ring),selector+' '+name(el)+' 焦点框越界')
    }
  }
  function readable(selector){
    const el=$(selector)
    check(el.offsetWidth&&el.textContent.trim()&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1&&
      contains(rect(el.closest('button,.steps')),rect(el)),selector+' 文字被裁切 '+el.textContent)
  }
  function checkPins(){
    const pins=visible('.pin span')
    check(pins.length===count,'整碗标注缺失 '+pins.length+'/'+count)
    const controls=visible('.lens-controls,#toolbar,#tools,#detail')
    for(const [i,pin] of pins.entries()){
      check(contains(screen,rect(pin)),'标注越界 '+pin.innerText)
      for(const other of [...pins.slice(i+1),...controls]){
        check(!intersects(rect(pin),rect(other)),pin.innerText+' 被遮挡 '+name(other))
      }
    }
  }
  if(pinsOnly)return checkPins()
  if(filtered){
    const clear=$('.filters .clear')
    check(visible('.filters .chosen').length===3&&visible('.back-btn').length===1&&clear.offsetWidth,'未进入已筛选状态')
    focusGroup('#toolbar','#toolbar button')
    const r=rect(clear)
    check(clear.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),'无法清空筛选')
    return
  }
  const lens=act=>$('#lens [data-act="'+act+'"]')
  const group=()=>focusGroup('.lens-controls','#lens button,#lens .steps>span')
  check(document.documentElement.dataset.lens==='vessel'&&lens('design').offsetWidth&&lens('bowls').offsetWidth,'未显示碗款')
  group()
  readable('#lens [data-act=design] strong')
  lens('macro').click()
  check(visible('#stop-title').length===1,'未进入看粉')
  group()
  const seen=new Set()
  for(let i=0;i<count;i++){
    readable('#stop-title')
    seen.add($('#stop-title').textContent)
    if(count>1){
      check($('#stop-count').textContent===(i+1)+' / '+count,'微距计数错误')
      $('#lens [data-act=step][data-v="1"]').click()
    }
  }
  check(seen.size===count,'微距未遍历所有配料')
  lens('overview').click()
  // The camera updates the projections on the next animation frame.
  await new Promise(done=>requestAnimationFrame(done))
  group()
  focusGroup('#modes','#modes button')
  focusGroup('.zoom','.zoom button')
  check(contains(screen,rect($('#tools'))),'底栏越界')
  checkPins()
  lens('vessel').click()
}

try{
  for(const [dish,lang,count] of cases){
    // Load the shared URL as a new document. A hash-only navigation selects
    // the next dish in the existing scene instead of applying the URL view.
    await page.goto('about:blank')
    await page.goto(file+'?lang='+lang+'&view=vessel#'+encodeURIComponent(dish))
    await page.locator('#lens [data-act=design]').waitFor()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    if(dish==='江州卷筒粉'){
      await page.locator('#q').fill('江州')
      const result=page.locator('#results [data-act=search-hit]').first()
      await result.focus()
      assert.ok(await result.isVisible(),'搜索结果获得焦点时应保持展开')
      await page.locator('#lens [data-act=design]').focus()
      assert.ok(await page.locator('#results').isHidden(),'离开搜索区后列表仍遮挡看碗操作')
    }
    for(const size of screens){
      await resize(size)
      await page.evaluate(inspectControls,{count})
    }
    if(dish==='江州卷筒粉'){
      await resize([375,667])
      await click('#lens [data-act=overview]')
      await ready()
      const left=()=>page.locator('.pin span').evaluateAll(els=>Math.min(...els.map(el=>el.getBoundingClientRect().left)))
      const start=await left()
      await page.keyboard.down('Shift')
      await page.mouse.move(94,257)
      await page.mouse.down()
      await page.mouse.move(352,257,{steps:8})
      await page.mouse.up()
      await page.keyboard.up('Shift')
      await ready()
      assert.ok(await left()>start+100,'拖动未实际移动标注')
      await page.evaluate(inspectControls,{count,pinsOnly:true})
    }
  }
  console.log('✓ 三语焦点框、碗名、微距计数及整碗标注，'+screens.length*cases.length+' 组')
  // Below the stacked controls the full left column is available. Exercise
  // the measured, two-line English label after a real zoom and locale swap.
  await resize([960,540])
  await page.goto(file+'?lang=zh-CN&view=inspect#'+encodeURIComponent('柳州螺蛳粉'))
  await page.locator('#ingredients3d .pin span').first().waitFor()
  await click('#tools [data-act="in"]')
  // WKWebView on macOS measured a 161 px toolbar and a 148 px two-line
  // label with enlarged text. Reproduce the occupied space in Chromium.
  const enlarged=await page.addStyleTag({content:`
    html[lang=en] .lens-controls{min-width:161px}
    html[lang=en] .pin span{font-size:18px}
  `})
  await click('header [data-act="language"]')
  await click('#languages [data-v="en"]')
  await ready()
  assert.equal(await page.locator('#percent').textContent(),'120%')
  assert.equal(await page.locator('#ingredients3d [data-v="ingredient:酸笋"]').textContent(),'Pickled bamboo')
  await page.evaluate(inspectControls,{count:6,pinsOnly:true})
  const bamboo=await page.locator('#ingredients3d [data-v="ingredient:酸笋"] span').boundingBox()
  const stacked=await page.locator('.lens-controls').boundingBox()
  assert.ok(stacked.width>=161&&bamboo.width>=147&&bamboo.height>40,'应实际覆盖大字号换行')
  assert.ok(bamboo.y>stacked.y+stacked.height&&bamboo.x<stacked.x+stacked.width,'工具栏下方可放标注')
  await enlarged.evaluate(el=>el.remove())
  console.log('✓ 960 × 540 放大到 120% 后切英语，六个配料标注完整且无遮挡')
  // Model the macOS WebView's larger default text. Measure the individual
  // captions, since the legend container alone can hide an overflowing item.
  for(const lang of ['zh-CN','zh-TW','en']){
    await page.goto('about:blank')
    await page.goto(file+'?lang='+lang+'&view=graph')
    await page.locator('html[data-renderer=three]').waitFor({state:'attached'})
    await page.addStyleTag({content:'#legend,#modes button,#percent{font-size:17px!important}'})
    for(const size of [[1121,800],[1261,800],[1280,800],[1440,900]]){
      await resize(size)
      const {labels,left}=await page.evaluate(()=>({
        labels:[...document.querySelectorAll('#legend span')].map(el=>({
          ...el.getBoundingClientRect().toJSON(),text:el.textContent,overflow:el.scrollWidth-el.clientWidth
        })),
        left:document.querySelector('#tools').getBoundingClientRect().left
      }))
      assert.equal(labels.length,keys.length)
      for(const [i,l] of labels.entries()){
        const label=lang+' '+size.join(' × ')+' '+l.text
        assert.ok(l.width>0&&l.height>0&&l.top>=0&&l.bottom<=size[1]&&l.left>=0&&l.overflow<=1,label+' 图例完整可见')
        assert.ok(l.right<=left-4,label+' 图例与工具栏重叠 '+l.right+' > '+(left-4))
        for(const other of labels.slice(0,i))
          assert.ok(l.left>=other.right||l.right<=other.left||l.top>=other.bottom||l.bottom<=other.top,label+' 与 '+other.text+' 重叠')
      }
    }
  }
  await page.goto('about:blank')
  console.log('✓ 简中、繁中、英语在 4 个宽度放大字号后，五个图例均与工具栏分开')
  // The wide graph shows both recommendations needed to build a back stack.
  await resize([1440,900])
  await page.goto(file+'?lang=en&view=graph#'+encodeURIComponent('柳州螺蛳粉'))
  await click('#points [data-v="桂林米粉"]')
  await click('#points [data-v="柳州螺蛳粉"]')
  for(const [key,value] of [['province','province:广西'],['base','base:大米'],['more','ingredient:酸笋']]){
    await click('#toolbar [data-v="'+key+'"]')
    await click('#popup [data-v="'+value+'"]')
  }
  await page.keyboard.press('Tab')
  for(const size of [[390,844],[320,568]]){
    await resize(size)
    await page.evaluate(inspectControls,{filtered:true})
  }
  await click('.filters .clear')
  assert.equal(await page.locator('.filters .chosen').count(),0)
  console.log('✓ 手机同时显示返回、三项筛选、清空和随机按钮，实际清空成功')
  for(const lang of ['zh-CN','zh-TW','en']){
    await page.goto(file+'?lang='+lang)
    await click('header [data-act="catalog"]')
    await click('.view-switch [data-act="cards"]')
    while(await page.locator('[data-act="more-cards"]').count())await click('[data-act="more-cards"]')
    assert.equal(await page.locator('.card').count(),dishes.length)
    for(const size of [[320,568],[540,480],[1024,768]]){
      await resize(size)
      const bad=await page.locator('.card').evaluateAll(cards=>cards.flatMap(card=>{
        const text=card.querySelector('.card-text'),save=card.querySelector('.save')
        const heart=save.getBoundingClientRect(),range=document.createRange()
        range.selectNodeContents(text)
        if(!heart.width||!text.offsetWidth||text.scrollWidth>text.clientWidth+1||
          [...range.getClientRects()].some(r=>r.right>heart.left+.5&&r.bottom>heart.top+.5&&r.top<heart.bottom-.5))
          return [save.dataset.v]
        return []
      }))
      assert.deepEqual(bad,[],lang+' '+size+' 名录文字越界或被收藏按钮覆盖 '+bad.slice(0,5))
    }
  }
  console.log('✓ '+dishes.length+' 道粉的三语名录卡片与收藏按钮边界')
}finally{await browser.close()}
