// Social crawlers don't see a URL fragment and usually don't run JavaScript.
// Give each recipient the real app shell with the correct initial language,
// preview and destination. There is only one copy of the 3D app and the film.
import { mkdir,writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byName, dishes, provinces } from '../src/atlas.ts'
import { esc } from '../src/content.ts'
import { about, cityLabel, languages, locale, setLocale, titleOf, t } from '../src/i18n.ts'
import { dishPath, dishSlug } from '../src/share.ts'
import { tourPath } from '../src/intent.ts'
import { chapters, chapterName, copy } from '../site/chapters.js'
import { cardLabels, cardPath, renderCards } from './cards.mjs'

function metadata(html,{title,description,url,image,alt,entry=''}) {
  const og={
    type:'website',url,title,description,image,'image:alt':alt,'image:type':'image/jpeg',
    'image:width':'1200','image:height':'630',site_name:t('中国粉食图谱'),
    locale:locale==='en'?'en_US':locale.replace('-','_')
  }
  const twitter={card:'summary_large_image',title,description,image,'image:alt':alt}
  const tags=(data,key,prefix)=>Object.entries(data).map(([name,value])=>
    '<meta '+key+'="'+prefix+':'+name+'" content="'+esc(value)+'">')
  const head=[
    '<title>'+esc(title)+'</title>','<link rel="canonical" href="'+esc(url)+'">',
    ...tags(og,'property','og'),...tags(twitter,'name','twitter')
  ].join('\n  ')
  return html.replace('<html lang="zh-CN">','<html lang="'+locale+'">')
    .replace(/<meta name="description" [^>]+>/,()=>'<meta name="description" content="'+esc(description)+'">')
    .replace(/<title>.*?<\/title>/,()=>head)
    .replace('<meta charset="utf-8">','<meta charset="utf-8">'+entry)
}

function entry(home,name,chapter) {
  // Only forward a known lens and bowl. Never interpolate arbitrary query
  // strings, local URLs or user-supplied destinations into a share link.
  const base=chapter?home+'tour/':home
  const init=chapter?'url.searchParams.set("chapter","'+chapter+'")':`
    const params=new URLSearchParams(location.search),view=params.get("view")
    if(["food","vessel","inspect","flat"].includes(view))url.searchParams.set("view",view)
    if(params.get("bowl")==="art")url.searchParams.set("bowl","art")
    url.hash="${encodeURIComponent(name)}"`
  return `
  <base href="${esc(base)}">
  <script>{
    const url=new URL(document.baseURI)
    url.searchParams.set("lang","${locale}")
    ${init}
    history.replaceState(null,"",url)
    document.querySelector('base').remove()
  }</script>`
}

export async function stageSharePages(dir,origin,atlas,tour){
  const mount=new URL(origin+'/').pathname
  const cards=[],paths=new Set()
  async function page(path,html,image,props){
    if(paths.has(path))throw new Error('重复分享地址 '+path)
    paths.add(path)
    const folder=join(dir,path)
    await mkdir(folder,{recursive:true})
    await writeFile(join(folder,'index.html'),metadata(html,{...props,url:origin+path,image:origin+image}))
  }
  setLocale('zh-CN')
  const home=cardPath('atlas')
  cards.push({dish:dishes[0],path:home,labels:{
    title:t('中国粉食图谱'),brand:'Fen Atlas',subtitle:'A 3D atlas of Chinese noodles',en:false,
    location:'从柳州螺蛳粉出发',caption:provinces.length+' 个省级地区  ·  '+dishes.length+' 条粉食档案'
  }})
  await page('/',atlas,home,{title:t('中国粉食图谱'),alt:'中国粉食图谱与柳州螺蛳粉的铁盆',
    description:'从柳州螺蛳粉出发，在三维图谱里探索全国各地的粉食、配料和用碗。支持简体中文、繁體中文、English。'})
  if(tour)await page('/tour/',tour,cardPath('tour-1'),{
    title:copy[locale][2]+' · '+copy[locale][0],description:copy[locale][3],alt:copy[locale][2]+' · 柳州螺蛳粉'
  })
  for(const lang of Object.keys(languages)){
    setLocale(lang)
    for(const dish of dishes){
      const image=cardPath(dishSlug(dish))
      cards.push({dish,path:image,labels:cardLabels(dish)})
      await page(dishPath(dish),atlas,image,{
        title:titleOf(dish)+' · '+t('中国粉食图谱'),description:about(dish),
        alt:titleOf(dish)+' · '+cityLabel(dish)+' · '+t('盛粉示意'),entry:entry(mount,dish.name)
      })
    }
    if(tour)for(const [i,[frame,,name]] of chapters.entries()){
      const n=i+1,dish=byName.get(name)
      const image=cardPath('tour-'+n)
      const label=chapterName(lang,i),time='00:'+String(Math.round(frame/30)).padStart(2,'0')
      const labels={...cardLabels(dish),location:copy[lang][2],caption:time+'  ·  '+label}
      cards.push({dish,path:image,labels})
      await page(tourPath(lang,n),tour,image,{
        title:label+' · '+copy[lang][2],description:copy[lang][3]+' '+copy[lang][4],
        alt:label+' · '+titleOf(dish),entry:entry(mount,name,n)
      })
    }
  }
  setLocale('zh-CN')
  await renderCards(dir,cards)
  console.log('分享页面 '+paths.size+' · 3D 预览图 '+cards.length)
}
