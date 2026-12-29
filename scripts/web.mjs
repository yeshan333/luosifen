import { build } from 'esbuild'
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { watch } from 'node:fs'
import { publicOrigin } from '../src/intent.ts'

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(base)
const get = name => readFile(name, 'utf-8')
const dataURL = async name => 'data:' + (name.endsWith('woff2') ? 'font/woff2' : 'image/webp') + ';base64,' + (await readFile('assets/'+name)).toString('base64')
const names = ['bowls-1','bowls-2','bowls-3','bowls-4','bowls-5','specialties','lijiang','luosifen','vessels','tableware']
const address=new URL(process.env.FEN_ATLAS_ORIGIN||publicOrigin)
// A project site lives below the owner's domain. Keep the prefix in public
// links, but never put credentials, a query or a fragment into a shared URL.
if(address.protocol!=='https:' || address.href!==address.origin+address.pathname || address.pathname.includes('//'))
  throw new Error('FEN_ATLAS_ORIGIN 应为 HTTPS 站点地址，可包含项目路径')
const publicBase=address.href.replace(/\/$/,'')
async function bundle() {
  const urls = Object.fromEntries(await Promise.all(names.map(async n => [n, await dataURL(n + '.webp')])))
  const options = {
    entryPoints:['src/main.ts'], format:'iife', platform:'browser', target:['safari17','chrome117','firefox120'],
    minify:true, legalComments:'inline', charset:'utf8', bundle:true, write:false,
  }
  const ts = await build({...options, define:{__ATLAS_ORIGIN__:JSON.stringify(publicBase),__ATLAS_IMAGES__:'globalThis.fenImages',__ATLAS_FILM__:'false'}})
  const font = await dataURL('title.woff2')
  // Blobs are embedded once, shared by WebGPU and the CSS fallback. No file:
  // subresource reads, CDNs, server or browser module permissions are needed.
  const preamble = `globalThis.fenImages=${JSON.stringify(urls)};for(const [k,v] of Object.entries(globalThis.fenImages))document.documentElement.style.setProperty('--'+k,'url("'+v+'")')`
  // The serving gallery is CSS-only. Its data URI no longer fits in a
  // Chromium custom property, so put it directly in its shared rule.
  const servings=await dataURL('servings.webp'),previews=await dataURL('previews.webp')
  const css = (await get('assets/style.css')).replace(/url\(['"]?(?:\.\/)?title\.woff2['"]?\)/g, () => `url("${font}")`)
    .replace(/url\(['"]?(?:\.\/)?([\w-]+)\.webp['"]?\)/g, (_,n) => n==='servings'||n==='previews' ? `url("${n==='servings'?servings:previews}")` : `var(--${n})`)
  const js = ts.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
  const notices = [await get('LICENSE'),await get('assets/OFL.txt'),await get('node_modules/three/LICENSE'),await get('assets/LOCALES-NOTICE.txt')].join('\n\n')
  const html = (await get('index.html'))
    .replace('<link rel="stylesheet" href="./assets/style.css">', () => `<style>${css}</style><script>${preamble}</script>`)
    .replace('<!-- web-entry -->', () => `<script type="text/plain" id="licenses">${notices}</script><script>${js}</script>`)
  await mkdir('dist', {recursive:true})
  // Bundle the model on each rebuild so the JSON modules are refreshed too.
  const model = await build({entryPoints:['src/graph-export.ts'], platform:'node', format:'esm', bundle:true, write:false})
  const { exportGraph, localizedGraph, dishes, sources, connections } = await import('data:text/javascript;base64,'+Buffer.from(model.outputFiles[0].contents).toString('base64'))
  const graph = exportGraph()
  await writeFile('dist/index.html', html)
  await writeFile('dist/graph.json', JSON.stringify(graph,null,2)+'\n')
  for (const lang of ['zh-TW','en']) {
    await writeFile(`dist/graph.${lang}.json`,JSON.stringify(localizedGraph(lang,graph),null,2)+'\n')
  }
  await writeFile('dist/atlas.json', JSON.stringify({dishes,sources,connections},null,2)+'\n')
  await writeFile('dist/NOTICE.txt', notices)
  if (process.argv.includes('--site')) {
    const { stageSite } = await import('./site.mjs')
    await stageSite(options,names,publicBase)
  }
  console.log(`dist/index.html  ${((await stat('dist/index.html')).size/1024/1024).toFixed(2)} MiB   ${dishes.length} 条 · ${graph.nodes.length} 节点 · ${graph.edges.length} 关系`)
}
await bundle()
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4173)
  const server = createServer(async (req,res) => {
    const path = req.url.split('?')[0]
    const resource = path === '/' ? '/index.html' : path
    if (!['/index.html','/graph.json','/graph.zh-TW.json','/graph.en.json','/atlas.json','/NOTICE.txt'].includes(resource)) {
      res.writeHead(404).end()
      return
    }
    const type = resource.endsWith('json') ? 'application/json' : resource.endsWith('txt') ? 'text/plain' : 'text/html'
    res.writeHead(200,{'content-type':type+'; charset=utf-8','cache-control':'no-store'})
    res.end(await readFile('dist' + resource))
  })
  server.listen(port, '127.0.0.1', () => console.log(`本机预览 http://127.0.0.1:${port}/`))
  let timer
  for (const name of ['src','data','data/i18n','assets','index.html']) watch(name,()=> {
    clearTimeout(timer)
    timer = setTimeout(() => bundle().catch(console.error), 160)
  })
}
