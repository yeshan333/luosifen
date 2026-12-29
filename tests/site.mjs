// Smoke-test the exact public tree over HTTP, including actual media decoding.
import assert from 'node:assert/strict'
import { checkPreview } from './previews.mjs'
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { lstat, mkdir, readdir, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { once } from 'node:events'
import { headless } from '../scripts/chrome.mjs'
import { checkCards, checkSharing, checkOfflineSharing, mount } from './sharing.mjs'

const root='dist/site'
// The Surge CLI records these paths locally after a successful upload.
// Keep them off the development server and check the deployed result below.
const metadata=['CNAME','.surge/base.json']
const files=[]
const formats={'.mp4':'video/mp4','.webm':'video/webm','.js':'text/javascript','.html':'text/html','.webp':'image/webp',
  '.woff2':'font/woff2','.json':'application/json','.txt':'text/plain','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg'}
for (const file of await readdir(root,{recursive:true})){
  const info=await lstat(join(root,file))
  if (info.isDirectory()){
    assert.ok(['assets','tour','.surge','s','cards'].includes(file) ||
      /^(s|tour)\/(zh-cn|zh-tw|en)(\/[a-z0-9]+)?$/.test(file),'意外目录 '+file)
    continue
  }
  assert.ok(info.isFile(),'仅允许常规文件 '+file)
  if(metadata.includes(file))continue
  assert.ok(!file.split('/').some(p=>p.startsWith('.')) && formats[extname(file)],'意外发布文件 '+file)
  files.push(file)
}
const media=files.includes('tour/index.html')
await checkCards(root,media,files)
const server=createServer(async(req,res)=>{
  const {pathname}=new URL(req.url,'http://localhost')
  if(!pathname.startsWith(mount))return res.writeHead(404).end()
  const path=pathname.slice(mount.length)
  const name=!path || path.endsWith('/')?path+'index.html':path
  if(!files.includes(name) || !formats[extname(name)])return res.writeHead(404).end()
  const source=join(root,name)
  const {size}=await stat(source)
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start=Number(range?.[1]||0),end=Math.min(Number(range?.[2]||size-1),size-1)
  const headers={'Content-Type':formats[extname(name)],'Accept-Ranges':'bytes','Content-Length':end-start+1}
  if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
  res.writeHead(range?206:200,headers)
  const file=createReadStream(source,{start,end})
  res.on('close',()=>file.destroy())
  file.pipe(res)
})
const external=process.argv[2]
if(!external){
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
}
const url=external || 'http://127.0.0.1:'+server.address().port+mount
assert.equal(new URL(url).pathname,mount,'测试地址和构建路径不符')
const browser=await headless()
try {
  const errors=[],requests=[]
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  for(const name of metadata){
    const response=await page.request.get(new URL(name,url).href,{maxRedirects:0})
    assert.equal(response.status(),404,'本地 Surge 文件不应公开 '+name)
  }
  console.log('✓ CNAME 和 .surge/base.json 均未公开')
  const folder='.artifacts/'+(external?'live-site':'local-site')
  await mkdir(folder,{recursive:true})
  const photo=name=>page.screenshot({path:join(folder,name+'.png'),fullPage:true})
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
  page.setDefaultTimeout(external?60000:12000)
  await page.goto(url)
  await page.locator('html[data-renderer="three"] #detail h1').waitFor()
  assert.equal(await page.locator('#detail h1').textContent(),'柳州螺蛳粉')
  assert.ok(!requests.some(u=>/\.(mp4|webm)(\?|$)/.test(u)),'图谱首屏预取了视频')
  assert.equal(await page.locator('.tour-icon').count(),Number(media))
  await page.evaluate(()=>document.fonts.ready)
  await photo('atlas')
  for(const lang of ['en','zh-TW','zh-CN']){
    await page.locator('header [data-act=language]').click()
    await page.locator('#languages [data-v="'+lang+'"]').click()
    for(const width of [320,390,768,1024,1199,1200,1280,1440]){
      await page.setViewportSize({width,height:820})
      const bounds=await page.evaluate(()=>{
        const header=document.querySelector('header')
        return [...header.querySelectorAll('button,a,input')].filter(e=>e.offsetWidth>0 && !e.closest('.float'))
          .filter(e=>e.getBoundingClientRect().right>innerWidth+.5 || e.getBoundingClientRect().left<-.5)
          .map(e=>e.outerHTML.slice(0,90))
      })
      assert.deepEqual(bounds,[],lang+' header '+width+' '+bounds)
    }
  }
  await page.locator('[data-act=help]').click()
  assert.equal(await page.locator('.tour-link').count(),Number(media))
  await page.locator('#modal [data-act=dismiss]').click()
  console.log('✓ 三语图谱与 8 种页宽，首屏无影音请求')
  if(media){
    await page.locator('.tour-icon').click()
    await page.locator('#list li').first().waitFor()
    await page.waitForFunction(()=>document.querySelector('video').readyState>=1)
    const film=page.locator('video')
    const props=await film.evaluate(v=>[v.paused,v.muted,v.videoWidth,v.videoHeight,v.duration,v.currentSrc])
    assert.deepEqual(props.slice(0,4),[true,false,1440,900])
    assert.ok(Math.abs(props[4]-1367/30)<.04,props)
    assert.match(props[5],/\.mp4$/)
    await photo('tour')
    const chapters=page.locator('li button')
    assert.equal(await chapters.count(),8)
    // Sample the decoded media stream, not just audio track metadata.
    await film.evaluate(v=>{
      const ctx=new AudioContext(),source=ctx.createMediaElementSource(v)
      const meter=ctx.createAnalyser()
      source.connect(meter)
      meter.connect(ctx.destination)
      window.activeSound=()=>{
        const samples=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(samples)
        return !v.paused && !v.muted && v.currentTime>0 && samples.some(x=>Math.abs(x)>.012)
      }
      v.addEventListener('play',()=>ctx.resume())
    })
    await chapters.first().click()
    await page.waitForFunction(()=>window.activeSound())
    for (const [i,expected] of ['柳州螺蛳粉','柳州螺蛳粉','柳州螺蛳粉','柳州螺蛳粉','长安滤粉','融水刮盆粉','南宁老友粉','桂林米粉'].entries()){
      await chapters.nth(i).click()
      await page.waitForFunction(i=>{
        const v=document.querySelector('video')
        return !v.seeking && v.readyState>=2 && document.querySelectorAll('li button')[i].hasAttribute('aria-current')
      },i)
      assert.equal(decodeURIComponent(new URL(await page.locator('#visit').evaluate(a=>a.href)).hash.slice(1)),expected)
    }
    await film.evaluate(v=>v.pause())
    const pos=await film.evaluate(v=>v.currentTime)
    for (const lang of ['zh-TW','en','zh-CN']){
      await page.selectOption('#language',lang)
      assert.equal(await page.locator('html').getAttribute('lang'),lang)
      assert.equal(await film.evaluate(v=>v.currentTime),pos)
      for(const width of [320,390,740,1024,1440]){
        await page.setViewportSize({width,height:844})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+width)
        if (width===390 && lang==='en')await photo('mobile')
      }
    }
    await film.evaluate(v=>{v.src='../FenAtlas-3D.webm';v.load()})
    await page.waitForFunction(()=>document.querySelector('video').readyState>=1)
    assert.ok(await film.evaluate(v=>v.canPlayType('video/webm; codecs="vp9, vorbis"') && Math.abs(v.duration-1367/30)<.05))
    await chapters.nth(4).click()
    await page.waitForFunction(()=>window.activeSound() && document.querySelector('video').currentTime>=21.4)
    await film.evaluate(v=>v.pause())
    await page.locator('#visit').click()
    await page.locator('.design-card strong').waitFor()
    assert.equal(await page.locator('.design-card strong').textContent(),'滤粉双钢碗')
    console.log('✓ MP4 与 WebM 实际音频解码、8 个章节定位、切换语言保留进度、从视频返回融安滤粉双钢碗')
  }
  await checkSharing(page,url,media,photo)
  await checkOfflineSharing(browser)
  await checkPreview(page,url)
  assert.deepEqual(errors,[])
  assert.deepEqual(requests.filter(u=>!u.startsWith(url)),[])
  console.log('✓ 网页与素材均来自本站，无加载错误')
} finally {
  await browser.close()
  if(!external)server.close()
}
