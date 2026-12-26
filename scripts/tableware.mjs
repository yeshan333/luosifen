// Render the gallery from the real meshes in a single offline contact sheet.
// Normal builds use the checked-in WebP and never need a headless browser.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync } from 'node:fs'
import { build } from 'esbuild'
import { headless } from './chrome.mjs'
import assert from 'node:assert/strict'

import { servingColumns, servingRows } from '../src/vessels.ts'
import { previewColumns, previewRows } from '../src/previews.ts'
const previews=process.argv.includes('--previews')
const shop=previews||process.argv.includes('--shop')
const file=previews?'previews':shop?'servings':'tableware'
const columns=previews?previewColumns:servingColumns, rows=previews?previewRows:servingRows
const unit=Math.min(previews?7:10,Math.floor(4096/Math.max(46*columns,30*rows)))
const width=shop?columns*46*unit:6*440,height=shop?rows*30*unit:8*240
const source=await build({
  entryPoints:['scripts/tableware-scene.ts'],format:'iife',globalName:'studio',
  platform:'browser',target:'chrome117',bundle:true,minify:true,write:false
})
mkdirSync('.artifacts',{recursive:true})
const url='data:image/webp;base64,'+readFileSync('assets/vessels.webp').toString('base64')
const browser=await headless()
try{
  const page=await browser.newPage({viewport:{width,height},offline:true,deviceScaleFactor:1})
  await page.setContent('<style>body{margin:0;background:transparent}canvas{display:block}</style>')
  await page.addScriptTag({content:source.outputFiles[0].text})
  await page.evaluate(({url,shop,unit,previews})=>studio.render(url,shop,unit,previews),{url,shop,unit,previews})
  await page.screenshot({path:`.artifacts/${file}.png`,omitBackground:true})
  execFileSync('cwebp',['-quiet','-sharp_yuv','-q',previews?'87':'95','-m','6',`.artifacts/${file}.png`,'-o',`.artifacts/${file}.webp`])
  assert.ok(readFileSync(`.artifacts/${file}.webp`).length>60000,'缩略图没有渲染出来')
  renameSync(`.artifacts/${file}.webp`,`assets/${file}.webp`)
  console.log('已生成 '+file+'.webp',width,height)
}finally{await browser.close()}
