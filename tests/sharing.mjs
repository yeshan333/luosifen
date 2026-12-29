import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dishes } from '../src/atlas.ts'
import { languages, setLocale, titleOf, about } from '../src/i18n.ts'
import { esc } from '../src/content.ts'
import { dishSlug } from '../src/share.ts'
import { publicOrigin } from '../src/intent.ts'
import { chapters, chapterName } from '../site/chapters.js'

const address=new URL(process.env.FEN_ATLAS_ORIGIN||publicOrigin)
export const mount=address.pathname.replace(/\/?$/,'/')
const origin=address.origin+mount.slice(0,-1)
// Read the unexecuted HTML, as a social crawler would. Check every record,
// not just the first route or the JS-rendered page title.
export async function checkCards(root,media,files){
  const used=new Set()
  async function check(path,lang,title,description,image,route){
    const file=join(path,'index.html')
    const html=await readFile(join(root,file),'utf8')
    const tags=Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)].map(m=>[m[1],m[2]]))
    assert.ok(html.includes('<html lang="'+lang+'">'),file)
    if(route){
      assert.ok(html.includes(route),file+' initial selection')
      const base=path.startsWith('/tour/')?mount+'tour/':mount
      assert.ok(html.includes('<base href="'+esc(base)+'">'),file+' site path')
    }
    assert.ok(html.includes('<link rel="canonical" href="'+esc(origin+path)+'">'),file+' canonical')
    assert.equal(tags['og:url'],origin+path,file)
    assert.equal(tags['twitter:card'],'summary_large_image',file)
    assert.equal(tags['og:image:width'],'1200')
    assert.equal(tags['og:image:height'],'630')
    for(const network of ['og','twitter']){
      assert.ok(tags[network+':title'].includes(esc(title)),file+' title')
      if(description)assert.equal(tags[network+':description'],esc(description),file)
      assert.ok(tags[network+':image:alt'],file)
      assert.equal(tags[network+':image'],origin+'/cards/'+image+'.jpg',file)
    }
    const data=await readFile(join(root,'cards',image+'.jpg'))
    assert.ok(data.length>13000 && data.length<5000000,image)
    assert.equal(data.readUInt16BE(0),0xffd8)
    const sof=data.indexOf(Buffer.from([0xff,0xc0]))
    assert.ok(sof>0,image)
    assert.equal(data.readUInt16BE(sof+5),630)
    assert.equal(data.readUInt16BE(sof+7),1200)
    used.add(image)
  }
  await check('/','zh-CN','中国粉食图谱',null,'zh-cn-atlas')
  if(media)await check('/tour/','zh-CN','广西之旅',null,'zh-cn-tour-1')
  for(const lang of Object.keys(languages)){
    setLocale(lang)
    const key=lang.toLowerCase()
    for(const d of dishes){
      const slug=dishSlug(d)
      await check('/s/'+key+'/'+slug+'/',lang,titleOf(d),about(d),key+'-'+slug,'url.hash="'+encodeURIComponent(d.name)+'"')
    }
    if(media)for(const i of chapters.keys()){
      await check('/tour/'+key+'/'+(i+1)+'/',lang,chapterName(lang,i),null,key+'-tour-'+(i+1),'"chapter","'+(i+1)+'"')
    }
  }
  setLocale('zh-CN')
  assert.equal(files.filter(p=>p.startsWith('cards/')).length,used.size)
  assert.equal(files.filter(p=>p.endsWith('.html')).length,used.size+Number(media))
  console.log('✓ '+used.size+' 张三语 JPEG，逐页核对原始 HTML、X 卡片、Open Graph 与目标档案')
}

export async function checkSharing(page,base,media,photo){
  const browser=page.context(),intercepted=[]
  // Exercise the real target=_blank links without contacting X or posting.
  await browser.route('https://x.com/**',async route=>{
    intercepted.push(route.request().url())
    await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Local intent capture</title>'})
  })
  let clicks=0
  async function click(selector,label,headline){
    const link=page.locator(selector)
    assert.equal((await link.innerText()).trim(),label)
    assert.equal(intercepted.length,clicks,'未点击就发起了 X 请求')
    const [other]=await Promise.all([browser.waitForEvent('page'),link.click()])
    try{
      await other.waitForLoadState('domcontentloaded')
      assert.equal(await other.evaluate(()=>window.opener===null),true)
      assert.equal(intercepted.length,++clicks)
      const post=new URL(intercepted.at(-1))
      assert.equal(post.origin+post.pathname,'https://x.com/intent/tweet')
      assert.equal(post.href,await link.evaluate(a=>a.href))
      assert.ok(post.searchParams.get('text').includes(headline),post.searchParams.get('text'))
      const url=new URL(post.searchParams.get('url'))
      assert.equal(url.origin,address.origin)
      assert.ok(url.pathname.startsWith(mount),url.href)
      assert.equal(url.hash,'')
      return url.pathname.slice(mount.length-1)+url.search
    }finally{await other.close()}
  }
  async function visit(path){
    const target=new URL(path.slice(1),base)
    const response=await page.request.get(target.href,{headers:{'User-Agent':'Twitterbot/1.0'}})
    assert.equal(response.status(),200,target.href)
    const image=(await response.text()).match(/<meta name="twitter:image" content="([^"]+)"/)
    assert.ok(image,target.href)
    const preview=new URL(image[1])
    assert.equal(preview.origin,address.origin)
    assert.ok(preview.pathname.startsWith(mount+'cards/'),image[1])
    const file=preview.pathname.slice(mount.length)
    const jpg=await page.request.get(new URL(file,base).href)
    assert.equal(jpg.status(),200,image[1])
    assert.match(jpg.headers()['content-type'],/^image\/jpeg/)
    assert.deepEqual(await jpg.body(),await readFile(join('dist/site',file)))
    await page.goto(target.href)
    assert.equal(new URL(page.url()).pathname,path.startsWith('/tour/')?mount+'tour/':mount)
  }
  await page.setViewportSize({width:1440,height:900})
  await page.goto(base+'?lang=zh-CN&debug=private#'+encodeURIComponent('柳州螺蛳粉'))
  await page.locator('html[data-renderer="three"] a.share-x').waitFor()
  await page.locator('#detail [data-act=see-vessel]').click()
  await page.locator('html[data-lens=vessel]').waitFor()
  const basin=await click('#detail a.share-x','分享到 X','柳州螺蛳粉')
  assert.equal(basin,'/s/zh-cn/liuzhouluosifen/?view=vessel')
  await visit(basin)
  await page.locator('html[data-lens=vessel] #detail h1').waitFor()
  assert.equal(await page.locator('#detail .design-card strong').textContent(),'柳州铁盆')
  await page.locator('#lens [data-act=design]').click()
  await page.locator('#modal [data-act=swap-vessel][data-v=art]').click()
  assert.equal(await page.locator('#modal').isHidden(),true)
  assert.equal(await page.locator('#detail .design-card strong').textContent(),'柳江紫荆')
  const art=await click('#detail a.share-x','分享到 X','柳州螺蛳粉')
  assert.equal(art,'/s/zh-cn/liuzhouluosifen/?view=vessel&bowl=art')
  await visit(art)
  await page.locator('html[data-lens=vessel] #detail h1').waitFor()
  assert.equal(await page.locator('#detail .design-card strong').textContent(),'柳江紫荆')
  await page.locator('header [data-act=language]').click()
  await page.locator('#languages [data-v="zh-TW"]').click()
  const tw=await click('#detail a.share-x','分享到 X','柳州螺螄粉')
  assert.ok(tw.startsWith('/s/zh-tw/liuzhouluosifen/'),tw)
  await visit(tw)
  await page.locator('html[lang="zh-TW"] #detail h1').waitFor()
  assert.equal(await page.locator('#detail h1').textContent(),'柳州螺螄粉')
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'?lang=en&view=food#'+encodeURIComponent('桂林米粉'))
  await page.locator('html[data-lens=food] button.mini').click()
  await page.locator('a.share-x').scrollIntoViewIfNeeded()
  await photo('share-mobile')
  const mobile=await click('#detail a.share-x','Share on X','Guilin Rice Noodles')
  assert.equal(mobile,'/s/en/guilinmifen/?view=food')
  await visit(mobile)
  await page.locator('html[lang=en][data-lens=food] button.mini').waitFor()
  assert.equal(await page.locator('button.mini strong').textContent(),'Guilin Rice Noodles')
  console.log('✓ X 草稿拦截，铁盆、创作碗、繁体切换与英文手机粉身视角均能从分享链接还原')
  if(media){
    await page.goto(base+'tour/?lang=en')
    await page.locator('li button').nth(4).click()
    await page.locator('video').evaluate(v=>v.pause())
    const tour=await click('#share-x','Share on X','Rong’an and the side soup')
    assert.equal(tour,'/tour/en/5/')
    await visit(tour)
    await page.waitForFunction(()=>document.querySelector('video').readyState>=2 && !document.querySelector('video').seeking)
    const [pos,paused]=await page.locator('video').evaluate(v=>[v.currentTime,v.paused])
    assert.equal(paused,true)
    assert.ok(Math.abs(pos-643/30)<.04,String(pos))
    assert.equal(await page.locator('li button').nth(4).getAttribute('aria-current'),'step')
    await page.selectOption('#language','zh-TW')
    assert.equal(await click('#share-x','分享到 X','融安濾粉配清湯'),'/tour/zh-tw/5/')
    console.log('✓ X 视频链接还原当前章节和语言、保持暂停，切换语言保留章节')
  }
  assert.equal(intercepted.length,clicks)
}

export async function checkOfflineSharing(browser){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  try{
    const url=pathToFileURL(resolve('dist/index.html')).href
    await page.goto(url+'?render=basic&lang=en&local=private#'+encodeURIComponent('南宁老友粉'))
    const link=await page.locator('#detail a.share-x').getAttribute('href')
    const target=new URL(link).searchParams.get('url')
    assert.equal(target,origin+'/s/en/nanninglaoyoufen/')
    console.log('✓ 离线网页的分享链接未暴露本机文件路径或私有参数')
  }finally{await page.close()}
}
