// Open every illustrated bowl from the user's controls. The GPU crop is
// independent of translated captions, artwork and the simulated DOM overlay.
import assert from 'node:assert/strict'
import { checkPreview } from './previews.mjs'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { headless } from '../scripts/chrome.mjs'
import { byName } from '../src/atlas.ts'
import { vessels, designFor, served, emptyWare, servingColumns, servingRows } from '../src/vessels.ts'

const browser=await headless()
const url=pathToFileURL(resolve('dist/index.html')).href
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',request=>{if(/^https?:/.test(request.url()))errors.push(request.url())})
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.setDefaultTimeout(14000)
  await mkdir('.artifacts',{recursive:true})
  const get=q=>page.locator(q)
  const click=q=>get(q).click()
  const ready=async()=>{
    await get('html[data-renderer="three"][data-view="inspect"][data-lens="vessel"]').waitFor({state:'attached'})
    await page.evaluate(()=>document.fonts.ready)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
  }
  const printSheet=async output=>{
    // The same gallery, laid out on one sheet for printing.
    await page.setViewportSize({width:1320,height:3100})
    const style=await page.addStyleTag({content:`
      #modal{background:#fffaf1;backdrop-filter:none}
      .dialog.wide:has(.gallery){width:1280px;padding:26px 34px;max-height:none;box-shadow:none;background:#fffaf1;border:0}
      .gallery{overflow:visible;scrollbar-gutter:auto}
      .dialog-title h2{font:36px var(--serif)}
      .dialog-title button,.gallery-lead,.gallery-search,.gallery-tabs button[aria-pressed=false]{display:none}
      .gallery-tabs,.gallery-tabs button[aria-pressed=true]{background:none;box-shadow:none;padding-left:0;font-size:20px}
      .gallery button em{font-size:13px}
      .gallery-group>div{grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
      .gallery-group:first-child:has([data-set=art])>div{grid-template-columns:repeat(5,minmax(0,1fr))}
      .gallery-group h3{margin-top:12px;font-size:21px}
      .gallery button[aria-current],.gallery button:hover{color:var(--text);background:#fffdf7;box-shadow:inset 0 0 0 1px #e4d8c5}
      .gallery .portrait{max-width:178px}
      .gallery button{padding:12px}
      .gallery strong{font-size:16px}
      .gallery small{font-size:13px}
    `})
    await page.mouse.move(1,1)
    await page.evaluate(()=>{document.querySelector('.gallery').scrollTop=0})
    assert.ok(await get('.gallery').evaluate(g=>g.scrollHeight<=g.clientHeight+1))
    await get('.dialog').screenshot({path:'.artifacts/'+output+'.png'})
    await style.evaluate(node=>node.remove())
    await page.setViewportSize({width:1440,height:900})
  }
  await checkPreview(page,url)
  await page.goto(url+'?lang=zh-CN&view=flat')
  await get('html[data-renderer="three"]').waitFor({state:'attached'})
  assert.ok(await get('#node-focus .shop-thumb .shop-photo').isVisible())
  assert.equal(await get('#node-focus .shop-photo').evaluate(i=>getComputedStyle(i).backgroundPosition),
    await get('.cover.served-photo').evaluate(i=>getComputedStyle(i).backgroundPosition))
  await click('#modes [data-v=graph]')
  assert.ok(await get('#node-focus .shop-thumb').isHidden())
  await click('.vessel-link')
  await ready()
  await click('#lens [data-act=design]')
  await click('.gallery-link')
  assert.equal(await get('.gallery [aria-current=true]').getAttribute('data-v'),'柳州螺蛳粉')
  await page.mouse.move(1,1)
  await page.screenshot({path:'.artifacts/gallery.png'})
  await printSheet('all-bowls')
  const search=async query=>{
    await get('#bowl-query').fill(query)
    return get('.gallery button:visible').evaluateAll(items=>items.map(n=>n.dataset.v))
  }
  const liuzhou=['柳州螺蛳粉','柳州炒螺蛳粉','柳州干捞螺蛳粉','柳州牛杂螺蛳粉']
  for(const q of ['柳州 铁盆','柳州 鐵盆','Liuzhou steel basin','liuzhou tie piang']){
    assert.deepEqual(await search(q),liuzhou,q)
    assert.equal(await get('.gallery-group:visible h3 small').textContent(),'4 例')
  }
  assert.deepEqual(await search('蒙自'),['蒙自过桥米线'])
  await click('[data-act="shelf"][data-v="art"]')
  assert.equal(await get('#bowl-query').inputValue(),'蒙自')
  await click('[data-act="shelf"][data-v="shop"]')
  assert.deepEqual(await search('不存在的菜品事务所'),[])
  assert.ok(await get('#no-bowls').isVisible())
  assert.deepEqual(await search(''),served.map(v=>v.dish))
  const daily=await get('.gallery button').evaluateAll(btns=>btns.map(b=>[b.dataset.v,b.querySelector('small').textContent]))
  assert.equal(daily.length,served.length)
  assert.equal(await get('.gallery-group:first-child button').count(),served.filter(v=>byName.get(v.dish).province==='广西').length)
  const checkTile=async (q,index)=>{
    const css=await get(q).evaluate(i=>{
      const {backgroundImage,backgroundSize,backgroundPosition}=getComputedStyle(i)
      return [backgroundImage.startsWith('url("data:image/webp;base64,'),...backgroundSize.split(' ').map(parseFloat),...backgroundPosition.split(' ').map(parseFloat)]
    })
    assert.deepEqual(css.slice(0,3),[true,100*servingColumns,100*servingRows])
    assert.ok(Math.abs(css[3]-index%servingColumns*100/(servingColumns-1))<.01 &&
      Math.abs(css[4]-Math.floor(index/servingColumns)*100/(servingRows-1))<.01,q+' '+index)
  }
  for(const [i,[name,bowl]] of daily.entries()){
    const v=served[i]
    assert.deepEqual([name,bowl],[v.dish,v.name])
    if(i)await click('#lens [data-act=bowls]')
    await checkTile(`.gallery [data-v="${name}"] i`,emptyWare.length+i)
    await click(`.gallery [data-v="${name}"]`)
    await ready()
    assert.equal(await get('#detail h1').textContent(),name)
    assert.equal(await get('#detail .design-card strong').textContent(),bowl)
    assert.equal(await get('#detail .design-card span').textContent(),v.note)
    await checkTile('#detail .cover.served-photo',emptyWare.length+i)
    await checkTile('.design-card i',emptyWare.findIndex(w=>w.shape===v.shape&&w.profile===v.profile))
    const image=await page.screenshot({clip:{x:265,y:422,width:500,height:234},style:'#app{visibility:hidden!important}'})
    assert.ok(image.length>35000,name+' 模型缺失')
    await click('#lens [data-act=design]')
    assert.equal(await get('.dialog-title h2').textContent(),bowl)
    assert.deepEqual(await get('.vessel-info a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),
      [v.url,v.photo,v.extra].filter(Boolean),name)
    await page.keyboard.press('Escape')
  }
  console.log('✓ 离线逐项检查 '+daily.length+' 个日常实例、两种缩略图、用碗资料和多语言搜索')
  await click('#lens [data-act=bowls]')
  await search('柳州螺蛳粉')
  await get('#bowl-query').press('Enter')
  await ready()
  assert.equal(await get('#detail .design-card strong').textContent(),'柳州铁盆')
  await click('#lens [data-act=bowls]')
  await click('[data-act=shelf][data-v=art]')
  assert.equal(await get('.gallery [aria-current=true]').count(),0)
  await click('.gallery [data-v="柳州螺蛳粉"]')
  await ready()
  assert.equal(await get('#detail .design-card strong').textContent(),'柳江紫荆')
  await click('#lens [data-act=bowls]')
  const members=await get('.gallery button').evaluateAll(btns=>btns.map(b=>[b.dataset.v,b.querySelector('strong').textContent]))
  assert.equal(members.length,48)
  assert.equal(await get('.gallery-group:first-child button').count(),15)
  assert.equal(await get('.gallery [aria-current=true]').getAttribute('data-v'),'柳州螺蛳粉')
  await page.mouse.move(1,1)
  const groups=new Set(),frames=[]
  for(const [name,pattern] of members){
    const v=designFor(byName.get(name))
    assert.equal(v.name,pattern)
    if(groups.size)await click('#lens [data-act=bowls]')
    await click(`.gallery [data-v="${name}"]`)
    await ready()
    assert.equal(await get('#detail h1').textContent(),name)
    assert.equal(await get('#detail .design-card strong').textContent(),v.name)
    assert.equal(await get('#detail .design-card span').textContent(),v.note)
    const css=await get('.design-card i').evaluate(i=>getComputedStyle(i).backgroundPosition.split(' ').map(parseFloat))
    assert.ok(Math.abs(css[0]-(v.index%6)*20)<.01 && Math.abs(css[1]-Math.floor(v.index/6)*100/7)<.01)
    const paint=await page.screenshot({
      clip:{x:268,y:552,width:487,height:101},style:'#app{visibility:hidden!important}'
    })
    assert.ok(paint.length>12000,name+' 碗身图像缺失')
    assert.ok(!frames.some(frame=>frame.equals(paint)),name+' 碗壁与另一地区完全相同')
    frames.push(paint)
    groups.add(v.area)
    await click('#lens [data-act=design]')
    assert.equal(await get('.vessel-info a').getAttribute('href'),v.url)
    await page.keyboard.press('Escape')
  }
  assert.equal(groups.size,vessels.length)
  await click('#lens [data-act=bowls]')
  assert.equal(await get('.gallery [aria-current=true]').getAttribute('data-v'),members.at(-1)[0])
  assert.deepEqual(errors,[])
  console.log('✓ 离线点开全部 48 款，逐一核对三维碗壁、档案、纹样、灵感出处和当前选中项')
  await printSheet('creative-bowls')
  await page.setViewportSize({width:390,height:844})
  await page.goto(url+'?lang=zh-TW&view=bowls#'+encodeURIComponent('南寧老友粉'))
  await get('.gallery').waitFor()
  assert.equal(await get('.gallery [aria-current=true] strong').textContent(),'南寧老友粉')
  assert.equal(await get('.gallery [aria-current=true] small').textContent(),'紅線綠邊碗')
  await click('[data-act=shelf][data-v=art]')
  await click('.gallery [data-v="南宁老友粉"]')
  await ready()
  await click('#lens [data-act=bowls]')
  assert.equal(await get('.gallery [aria-current=true] strong').textContent(),'邕城錦花')
  await click('[data-act=shelf][data-v=shop]')
  await get('.gallery [data-v="桂林米粉"]').click()
  await ready()
  assert.equal(await get('#lens [data-act="design"] strong').textContent(),'桂林捲邊鋼碗')
  await page.goto(url+'?lang=en&view=food')
  await get('#stop-title').waitFor()
  assert.equal(await get('#stop-title').textContent(),'Rice noodles')
  await page.goto(url+'?lang=en&view=vessel&render=basic#'+encodeURIComponent('桂林米粉'))
  await get('.vessel-info').waitFor()
  assert.equal(await get('.dialog-title h2').textContent(),'Rolled steel bowl')
  await page.goto(url+'?lang=zh-CN&view=vessel&render=basic#'+encodeURIComponent('沙河粉'))
  await get('.vessel-info').waitFor()
  assert.match(await get('.vessel-info small').textContent(),/器形示意/)
  assert.equal(await get('.vessel-info a').count(),0)
  await click('.swap-vessel')
  assert.equal(await get('.vessel-info a').count(),1)
  await click('.swap-vessel')
  assert.equal(await get('.vessel-info a').count(),0)
  await page.goto(url+'?lang=zh-CN&view=vessel&bowl=art#'+encodeURIComponent('柳州螺蛳粉'))
  await ready()
  assert.equal(await get('#lens [data-act="design"] strong').textContent(),'柳江紫荆')
  await click('.mini[data-act="detail"]')
  assert.equal(await get('.design-card strong').textContent(),'柳江紫荆')
  assert.deepEqual(errors,[])
  console.log('✓ 手机碗名、繁体选碗、英文微距、默认器形、创作直达地址和兼容档案')
}finally{await browser.close()}
