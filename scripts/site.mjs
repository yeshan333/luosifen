// Only these public files can reach the network. Never upload the entire
// working tree or dist (it also contains native and local builds).
import { build } from 'esbuild'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { stageSharePages } from './share-pages.mjs'
import { logo } from '../src/icons.ts'

const read=file=>readFile(file,'utf8')
const media=['FenAtlas-3D.mp4','FenAtlas-3D.webm','tour.webp']
export async function stageSite(options,names,origin) {
  const video=media.every(file=>existsSync('dist/'+file))
  if (!video && media.some(file=>existsSync('dist/'+file)))throw new Error('视频文件不全，请先运行 npm run soundtrack 或 npm run demo')
  await mkdir('.artifacts',{recursive:true})
  const temp=await mkdtemp('.artifacts/site-')
  const dir=join(temp,'site')
  await mkdir(join(dir,'assets'),{recursive:true})
  const copy=(from,to=from)=>copyFile(from,join(dir,to))
  for(const file of ['atlas.json','graph.json','graph.zh-TW.json','graph.en.json','NOTICE.txt'])await copy('dist/'+file,file)
  for (const file of ['title.woff2','servings.webp','previews.webp',...names.map(name=>name+'.webp')])await copy('assets/'+file)
  const urls=Object.fromEntries(names.map(name=>[name,'./assets/'+name+'.webp']))
  const define={__ATLAS_ORIGIN__:JSON.stringify(origin)}
  const js=await build({...options,define:{...define,__ATLAS_IMAGES__:JSON.stringify(urls),__ATLAS_FILM__:String(video)}})
  const siteCSS=await read('site/links.css')
  await writeFile(join(dir,'assets/style.css'),await read('assets/style.css')+'\n'+siteCSS)
  await writeFile(join(dir,'assets/atlas.js'),js.outputFiles[0].contents)
  const seal=logo.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#af3526')
  await writeFile(join(dir,'seal.svg'),seal)
  const html=(await read('index.html')).replace('<!-- web-entry -->','<script src="./assets/atlas.js"></script>')
    .replace('<title>', '<link rel="icon" href="./seal.svg" type="image/svg+xml">\n  <link rel="license" href="./NOTICE.txt">\n  <title>')
  let tour
  if(video){
    await mkdir(join(dir,'tour'))
    for(const file of media)await copy('dist/'+file,file)
    tour=await read('site/index.html')
    await copy('site/tour.css','tour/tour.css')
    const script=await build({...options,define,entryPoints:['site/tour.js']})
    await writeFile(join(dir,'tour/tour.js'),script.outputFiles[0].contents)
  }
  await stageSharePages(dir,origin,html,tour)
  // A fresh allowlist on every build prevents removed pages or old videos
  // surviving an update. Only replace a directory produced by this script.
  if(existsSync('dist/site')){
    if(!existsSync('dist/site/assets/atlas.js'))throw new Error('dist/site 中已有其他内容，请移走后重试')
    await rename('dist/site',join(temp,'previous'))
  }
  await rename(dir,'dist/site')
  await rm(temp,{recursive:true,force:true})
  console.log('dist/site · '+(video?'含配乐导览和双格式视频':'仅图谱')+' · 首屏脚本 '+((await stat('dist/site/assets/atlas.js')).size/1048576).toFixed(2)+' MiB')
}
