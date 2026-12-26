// Capture the actual offline WebGPU page, with its normal input handlers and
// rendered geometry. Only stationary holds reuse a frame. Score the final cut.
import { served } from '../src/vessels.ts'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { headless } from './chrome.mjs'
import { addScore, ffmpeg } from './film.mjs'

const fps=30
const target='.artifacts/fen-atlas-demo.mp4'
await mkdir('.artifacts',{recursive:true})
const pipe=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0',
  '-an','-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',target],
{stdio:['pipe','ignore','inherit']})
const finished=once(pipe,'close')
const browser=await headless()
let sent=0
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const shot=async(count=1)=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))))
    const image=await page.screenshot({type:'png'})
    for(let i=0;i<count;i++){
      if(!pipe.stdin.write(image))await once(pipe.stdin,'drain')
      sent++
    }
  }
  const click=async (key,v)=>{
    await page.locator('[data-act="'+key+'"]'+(v?'[data-v="'+v+'"]':'')).first().click()
    await page.mouse.move(1,1)
    await page.waitForTimeout(220)
  }
  const hold=async(seconds)=>shot(Math.round(fps*seconds))
  const orbit=async (seconds,dx,dy)=>{
    const frames=Math.round(fps*seconds)
    await page.mouse.move(505,431)
    await page.mouse.down()
    for(let i=1;i<=frames;i++){
      const a=(1-Math.cos(i/frames*Math.PI))/2
      await page.mouse.move(505+dx*a,431+dy*a)
      await shot()
    }
    await page.mouse.up()
    await page.mouse.move(1,1)
  }
  await page.goto(pathToFileURL(resolve('dist/index.html')).href+'?lang=zh-CN')
  await page.locator('html[data-renderer="three"][data-view="graph"]').waitFor({state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  await hold(1.4)
  await orbit(2,100,54)
  await hold(.4)
  console.log('图谱旋转',sent)
  await click('view','inspect')
  assert.equal(await page.locator('.pin:visible').count(),6)
  await hold(1.5)
  await click('macro')
  assert.equal(await page.locator('#stop-title').textContent(),'圆粉')
  await hold(.95)
  await orbit(1.75,96,14)
  await click('step','1')
  await hold(1)
  await click('step','1')
  assert.equal(await page.locator('#stop-title').textContent(),'酸笋')
  await hold(1.15)
  await click('step','1')
  await hold(1.15)
  await click('vessel')
  await hold(.75)
  await orbit(2.5,268,8)
  await hold(.55)
  console.log('柳州铁盆与配料',sent)
  assert.equal(await page.locator('.design-card strong').textContent(),'柳州铁盆')
  await click('design')
  assert.equal(await page.locator('.vessel-info .bowl-refs a').count(),3)
  await hold(2.5)
  await click('collection')
  assert.equal(await page.locator('.gallery [data-set=shop]').count(),served.length)
  await hold(2.35)
  await page.locator('#bowl-query').fill('柳州')
  assert.deepEqual(await page.locator('.gallery button:visible').evaluateAll(b=>b.map(x=>x.dataset.v)),
    ['柳州螺蛳粉','柳州炒螺蛳粉','柳州干捞螺蛳粉','柳州牛杂螺蛳粉','柳州螺蛳粉火锅','长安滤粉','融水刮盆粉'])
  await hold(1.35)
  await click('pick-bowl','长安滤粉')
  assert.equal(await page.locator('.design-card strong').textContent(),'滤粉双钢碗')
  await hold(1.4)
  await orbit(1.1,24,79)
  await hold(.55)
  await click('bowls')
  await click('pick-bowl','融水刮盆粉')
  assert.equal(await page.locator('.design-card strong').textContent(),'刮盆粉钢碗')
  await hold(1.3)
  await click('macro')
  assert.equal(await page.locator('#stop-title').textContent(),'刮制米皮')
  await hold(1.3)
  console.log('融安两只碗和融水刮盆粉',sent)
  await click('vessel')
  await click('bowls')
  await click('pick-bowl','南宁老友粉')
  assert.equal(await page.locator('.design-card strong').textContent(),'红线绿边碗')
  await hold(1.15)
  await orbit(1.35,-117,7)
  await click('macro')
  assert.equal(await page.locator('#stop-title').textContent(),'带状宽粉')
  await hold(1.25)
  await click('overview')
  await hold(1.25)
  await click('language')
  await hold(.65)
  await click('lang','en')
  await hold(1)
  assert.equal(await page.title(),'Fen Atlas')
  await click('vessel')
  await hold(.9)
  await click('bowls')
  await hold(1.4)
  await click('pick-bowl','桂林米粉')
  assert.equal(await page.locator('.record h1').textContent(),'Guilin Rice Noodles')
  await hold(1.2)
  await orbit(1.65,112,20)
  await hold(.5)
  console.log('各地碗款与桂林钢碗',sent)
  await click('language')
  await hold(.65)
  await click('lang','zh-TW')
  await click('macro')
  await hold(.95)
  await click('step','1')
  await hold(1.4)
  await click('overview')
  await hold(1.25)
  await click('view','graph')
  await hold(1.75)
  console.log('繁体近景与图谱',sent)
  assert.deepEqual(errors,[])
}finally{
  pipe.stdin.end()
  await browser.close()
}
const [code]=await finished
assert.equal(code,0)
await addScore(target)
console.log('已保存 dist/FenAtlas-3D.mp4',sent,'帧',sent/fps,'秒')
