import { build } from 'esbuild'
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { headless } from './chrome.mjs'
import { logo } from '../src/icons.ts'
import { profiles, t, term, cityLabel, titleOf, locale, english } from '../src/i18n.ts'

export function cardLabels(dish){
  const en=english()
  return {
    title:titleOf(dish),subtitle:en?dish.name:profiles[dish.name].title,
    brand:t('中国粉食图谱'),location:cityLabel(dish),en,
    caption:[dish.base,dish.method,dish.taste].map(term).join('  ·  ')
  }
}
export const cardPath=name=>'/cards/'+locale.toLowerCase()+'-'+name+'.jpg'

export async function renderCards(dir,cards){
  await mkdir(join(dir,'cards'),{recursive:true})
  // Pages reuses the artwork rendered for this release. Copy only expected
  // images and fail on a missing dish rather than shipping incomplete cards.
  if(process.env.FEN_ATLAS_ARTWORK){
    for(const {path} of cards)await copyFile(join(process.env.FEN_ATLAS_ARTWORK,path),join(dir,path))
    return
  }
  const grouped=new Map()
  for(const {dish,path,labels} of cards){
    if(!grouped.has(dish.name))grouped.set(dish.name,[])
    grouped.get(dish.name).push({path,labels})
  }
  const script=await build({
    entryPoints:['scripts/card-scene.ts'],format:'iife',globalName:'artwork',
    platform:'browser',target:'chrome117',bundle:true,minify:true,write:false
  })
  const asset=async(file,type='image/webp')=>'data:'+type+';base64,'+(await readFile('assets/'+file)).toString('base64')
  const stamp=logo.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#af3526')
  const assets={
    landscape:await asset('lijiang.webp'),font:await asset('title.woff2','font/woff2'),
    vessels:await asset('vessels.webp'),stamp:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(stamp)
  }
  const browser=await headless()
  try {
    const page=await browser.newPage({offline:true})
    await page.addScriptTag({content:script.outputFiles[0].text})
    await page.evaluate(async resources=>{window.draw=await artwork.studio(resources)},assets)
    let i=0
    for(const [name,batch] of grouped){
      const images=await page.evaluate(([name,labels])=>window.draw(name,labels),[name,batch.map(card=>card.labels)])
      for(const [j,encoded] of images.entries()){
        const image=Buffer.from(encoded,'base64')
        if(image.length<13000)throw new Error('预览图异常 '+name)
        await writeFile(join(dir,batch[j].path),image)
      }
      if(++i%100===0)console.log('绘制分享卡片 · '+i+' / '+grouped.size)
    }
  }finally{await browser.close()}
}
