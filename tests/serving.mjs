// Exercise the shipped controls and canvas. The screenshots hide the HUD so
// moving a label or swapping the button text cannot make a gesture pass.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { headless } from '../scripts/chrome.mjs'
import { layout,newView } from '../src/layout.ts'
import { arrange,eye } from '../src/space.ts'
import { byName,dishes } from '../src/atlas.ts'
import { chopstick } from '../src/strands.ts'

const url=process.argv.find(s=>s.startsWith('https://'))
const site=url||pathToFileURL(resolve('dist/index.html')).href
const gl=process.argv.includes('--webgl2')
const browser=await headless()
const context=await browser.newContext({viewport:{width:1440,height:900},offline:!url,hasTouch:true})
const page=await context.newPage()
if(gl)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
page.setDefaultTimeout(12500)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const el=q=>page.locator(q)
const idle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
const wait=async state=>{
  await page.waitForFunction(s=>document.documentElement.dataset.serving===s,state)
  await idle()
}
const open=async(name='柳州螺蛳粉',lang='zh-CN')=>{
  await page.goto('about:blank')
  await page.goto(site+'?view=inspect&lang='+lang+'#'+encodeURIComponent(name))
  await el('html[data-renderer=three][data-view=inspect]').waitFor({state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  await wait('idle')
}
const lift=el('#lens [data-act=lift]')
const focus=()=>el('#node-focus').evaluate(e=>e.style.transform)
const pins=()=>el('.pin:visible').count()
const shot=clip=>page.screenshot({clip,style:'#app{visibility:hidden!important}'})
// Metal can round a repeated shading pass one 8-bit level differently.
// Inspect each pixel and require a substantial change over the moving area.
// Restoring a saved shot still has to return the exact original bytes.
const change=(a,b)=>page.evaluate(async bytes=>{
  const pixels=await Promise.all(bytes.map(async raw=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+raw)).blob())
    const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')
    ctx.drawImage(bitmap,0,0)
    return ctx.getImageData(0,0,bitmap.width,bitmap.height).data
  }))
  let count=0,max=0
  for(let i=0;i<pixels[0].length;i+=4){
    let n=0
    for(let j=i;j<i+3;j++)n=Math.max(n,Math.abs(pixels[0][j]-pixels[1][j]))
    max=Math.max(max,n)
    if(n>8)count++
  }
  return {max,count}
},[a.toString('base64'),b.toString('base64')])
const top={x:380,y:200,width:470,height:185}
const rim={x:258,y:650,width:508,height:98}
const handle={x:689,y:207,width:224,height:103}
const surface={x:540,y:589,width:123,height:50}
const hand=(w,h,yaw=0,pitch=0)=>{
  const t=arrange(layout(w,h,true,byName.get('柳州螺蛳粉'),dishes),true)
  const [x,y,z]=chopstick(.72,-1)
  return eye(t,{...newView(),yaw,pitch}).project({x,y,z})
}
try{
  await open()
  await el('#lens [data-act=lift] span').waitFor()
  assert.equal(await lift.innerText(),'挑粉')
  const still=await shot(top),base=await shot(rim),wood=await shot(handle),start=await focus()
  await lift.click()
  await wait('lift')
  await page.waitForTimeout(640)
  assert.equal(await pins(),0)
  const moving=await change(still,await shot(top)),metal=await change(base,await shot(rim))
  assert.ok(moving.count>6000,'上方网格没有抬起 '+JSON.stringify(moving))
  assert.ok(metal.max<=1,'挑粉时铁盆也跟着移动了 '+JSON.stringify(metal))
  assert.equal(await focus(),start)
  await wait('idle')
  assert.ok(still.equals(await shot(top)),'回落后未恢复原有取景')
  assert.equal(await pins(),6)
  const before=await shot(surface)
  await page.mouse.click(583,630)
  await wait('broth')
  const oil=await change(before,await shot(surface))
  assert.ok(oil.count>60,'汤面没有响应 '+JSON.stringify(oil))
  assert.ok((await change(wood,await shot(handle))).max<=1,'点汤不应抬动筷子')
  await wait('idle')
  assert.ok(before.equals(await shot(surface)))
  console.log('✓ 挑粉、汤面与复位的三维像素对照，铁盆及相机原位',{moving,metal,oil})
  const {x,y}=hand(1440,900)
  await page.mouse.move(x,y)
  await el('#map.can-lift').waitFor()
  await page.mouse.down()
  await page.mouse.move(x-52,y+64,{steps:4})
  await wait('lift')
  assert.ok((await change(still,await shot(top))).count>6000)
  await page.mouse.up()
  await wait('idle')
  assert.ok(still.equals(await shot(top)))
  await page.mouse.click(x,y)
  await wait('lift')
  await page.keyboard.press('0')
  await wait('idle')
  assert.equal(await pins(),6)
  assert.equal(await focus(),start)
  await page.keyboard.press('l')
  await wait('lift')
  await el('[data-act=view][data-v=graph]').click()
  await wait('idle')
  await el('[data-act=view][data-v=inspect]').click()
  await wait('idle')
  const homeAgain=await shot(top)
  assert.ok((await change(still,homeAgain)).max<=1,'换视图留下了挑粉形变')
  // Send the key immediately: matches may have changed before MQL dispatch.
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.keyboard.press('l')
  await wait('lift')
  const held=await shot(top)
  assert.ok((await change(still,held)).count>6000)
  assert.equal(await lift.getAttribute('aria-pressed'),'true')
  await page.waitForTimeout(2520)
  assert.ok(held.equals(await shot(top)),'减少动态效果下仍然有循环')
  await lift.click()
  await wait('idle')
  assert.ok(homeAgain.equals(await shot(top)))
  await page.keyboard.press('ArrowLeft')
  await idle()
  const turned=hand(1440,900,76*4.3/layout(1440,900,true,dishes[0],dishes).w)
  await page.mouse.click(turned.x,turned.y)
  await wait('lift')
  await page.keyboard.press('0')
  await wait('idle')
  await el('#q').fill('l')
  assert.equal(await lift.getAttribute('aria-pressed'),'false')
  await page.keyboard.press('Escape')
  console.log('✓ 筷子拖放、转动后拾取、重置、切视图、键盘和减少动态效果')
  // Go through the overview cache in between picks. The previous close-up
  // must not leave the ray pointing out of the last camera position.
  for(const [px,py,text] of [[385,514,'酸笋'],[409,413,'腐竹'],[619,429,'木耳'],[363,462,'花生']]){
    await page.mouse.click(px,py)
    await el('html[data-lens=food]').waitFor({state:'attached'})
    assert.equal(await el('#stop-title').innerText(),text)
    await el('#lens [data-act=overview]').click()
    await idle()
  }
  await el('.pin[data-v="ingredient:酸笋"]').click()
  assert.ok(await el('#detail .matches [data-v="南宁老友粉"]').isVisible())
  console.log('✓ 实物点选进入四种配料特写，文字标注仍能查同类')
  await open('桂林米粉','en')
  assert.equal(await lift.innerText(),'Lift')
  await lift.click()
  await wait('lift')
  assert.equal(await lift.innerText(),'Lower')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await wait('idle')
  await open('融水刮盆粉')
  assert.equal(await lift.count(),0)
  await open('柳州螺蛳粉','zh-TW')
  await page.setViewportSize({width:390,height:844})
  await idle()
  assert.match(await lift.getAttribute('aria-label'),/拖動筷子/)
  assert.ok(await lift.evaluate(button=>{
    const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    return [-21.5,21.5].every(d=>button.contains(document.elementFromPoint(x,y+d)))
  }),'触屏按钮上下各应可点到 22 像素')
  const cdp=await context.newCDPSession(page)
  const finger=(id,x,y)=>({id,x,y,radiusX:2,radiusY:2,force:.7})
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const p=hand(390,844),mobile=await focus()
  await touch('touchStart',finger(1,p.x,p.y))
  await touch('touchMove',finger(1,p.x-26,p.y-41))
  await wait('lift')
  assert.equal(await focus(),mobile)
  await touch('touchCancel')
  await wait('idle')
  assert.equal(await pins(),6)
  await touch('touchStart',finger(1,p.x,p.y))
  await touch('touchMove',finger(1,p.x,p.y-20))
  await wait('lift')
  await touch('touchStart',finger(1,p.x,p.y-20),finger(2,166,382))
  await touch('touchMove',finger(1,p.x+43,p.y-40),finger(2,118,430))
  await touch('touchEnd')
  await wait('idle')
  assert.ok(parseInt(await el('#percent').innerText())>130,'第二根手指未能接管缩放')
  await page.keyboard.press('0')
  await idle()
  await page.touchscreen.tap(227,481)
  await wait('broth')
  await wait('idle')
  await page.touchscreen.tap(131,425)
  await el('html[data-lens=food]').waitFor({state:'attached'})
  assert.equal(await el('#stop-title').innerText(),'酸筍')
  assert.deepEqual(errors,[])
  console.log('✓ 手机拖动、系统取消、双指接管、汤面与配料点选，'+(gl?'WebGL 2':'默认渲染器')+' 三语验收通过')
}finally{await browser.close()}
