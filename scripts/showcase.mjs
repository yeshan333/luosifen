// Photograph the same WebGPU views a reader can open via ?view=vessel or ?view=food.
// Keep the composition outside the app so it never changes the live camera.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dishes } from '../src/atlas.ts'
import { vesselFor } from '../src/vessels.ts'
import { logo } from '../src/icons.ts'
import { headless } from './chrome.mjs'

const overview=[
  ['柳州螺蛳粉','宽底、直壁、翻边，柳州人熟悉的铁盆。'],
  ['桂林米粉','素钢碗口卷起，碗底收窄，拌卤后添汤。'],
  ['南宁老友粉','取自粉店实拍，白碗内沿一圈深绿配细红线。']
]
const liuzhou=[
  ['柳州螺蛳粉','市区 · 装热汤粉的铁盆，底宽，口沿外翻。'],
  ['长安滤粉','融安 · 大碗装滤粉，小碗盛葱花清汤。',331],
  ['融水刮盆粉','融水 · 铁盘蒸米皮，刮进钢碗再浇卤。',359]
]
const url=pathToFileURL(resolve('dist/index.html')).href
const font=await readFile('assets/title.woff2','base64')
const browser=await headless()
try{
  await mkdir('docs',{recursive:true})
  const page=await browser.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const photograph=async (name,view,clip)=>{
    await page.goto(url+'?lang=zh-CN&view='+view+'#'+encodeURIComponent(name))
    await page.locator('html[data-renderer="three"][data-lens="'+view+'"]').waitFor({state:'attached'})
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await page.locator('#node-focus').getAttribute('data-v'),name)
    if(view==='food')await page.keyboard.press('ArrowUp')
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    return (await page.screenshot({clip,style:'#app{visibility:hidden!important}'})).toString('base64')
  }
  async function poster(examples,title,path){
    const cards=[]
    for(const [name,caption,y=532] of examples){
      const vessel=vesselFor(dishes.find(d=>d.name===name))
      const portrait=await photograph(name,'vessel',{x:0,y:104,width:1024,height:776})
      assert.equal(await page.locator('.design-card strong').textContent(),vessel.name)
      const detail=await photograph(name,'food',{x:0,y,width:1024,height:304})
      const cut=await page.locator('#stop-title').textContent()
      cards.push(`<article>
        <img class="portrait" src="data:image/png;base64,${portrait}">
        <div class="line"><h2>${name}</h2><b>${vessel.name}</b></div>
        <p>${caption}</p>
        <figure><img src="data:image/png;base64,${detail}"><span>${cut}</span></figure>
      </article>`)
    }
    assert.deepEqual(errors,[])
    const print=await browser.newPage({viewport:{width:1660,height:888},deviceScaleFactor:1,offline:true})
    await print.setContent(`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>
    @font-face{font-family:brush;src:url('data:font/woff2;base64,${font}')}
    *{box-sizing:border-box;margin:0}
    body{background:#fffaf1;color:#31251a;font-family:"PingFang SC",sans-serif;padding:0 38px 36px}
    header,header>div,.line{display:flex;align-items:center;justify-content:space-between}
    header{height:126px;border-bottom:1px solid #ccb998;margin-bottom:26px}
    header>div{font:42px brush,"Songti SC",serif;letter-spacing:3px;gap:15px}
    svg{width:53px;height:53px;color:#b33724;transform:rotate(-4deg)}
    h1,h2{font-family:"Songti SC","Noto Serif CJK SC",serif}
    h1{font-size:40px;letter-spacing:5px}h1 small{font:20px "PingFang SC",sans-serif;letter-spacing:4px;color:#995531;margin-right:30px}
    main{display:grid;grid-template-columns:repeat(3,512px);gap:24px}
    img{display:block;width:100%}
    .portrait{height:388px}
    .line{height:68px;padding:10px 3px 0}
    h2{font-size:33px;letter-spacing:2px}
    b{font-size:21px;font-weight:500;color:#9b3925;letter-spacing:1px}
    p{padding:0 3px 24px;line-height:1.6;color:#645142;font-size:20px}
    figure{position:relative;overflow:hidden}
    figure img{height:152px}
    span{position:absolute;bottom:12px;left:13px;background:#331d11df;color:#fff6e4;border-radius:4px;padding:5px 12px;letter-spacing:2px;font-size:17px}
    </style><header><div>${logo}中国粉食图谱</div><h1><small>粉店用碗</small>${title}</h1></header>
    <main>${cards.join('')}</main></html>`)
    await print.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
    const height=await print.evaluate(()=>document.body.offsetHeight)
    await print.setViewportSize({width:1660,height})
    await print.screenshot({path})
    console.log('已保存',path,1660,height)
    await print.close()
  }
  await poster(overview,'广西三碗粉','docs/guangxi-bowls.png')
  await poster(liuzhou,'柳州三地的用碗','docs/liuzhou-bowls.png')
}finally{await browser.close()}
