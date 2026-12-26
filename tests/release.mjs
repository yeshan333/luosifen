// Check the artifacts as a recipient would see them, in fresh directories.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { byName } from '../src/atlas.ts'
import { designFor } from '../src/vessels.ts'
import { publicOrigin } from '../src/intent.ts'

const dist = resolve('dist')
const read = async (...parts) => JSON.parse(await readFile(join(...parts),'utf8'))
const meta = await read('threert.json')
const bundleApp = process.argv.includes('--app')
const app = bundleApp ? meta.name+'.app' : 'FenAtlas-Desktop'
const releases = await readdir(dist)
const prefix=bundleApp ? 'FenAtlas-macOS-' : 'FenAtlas-Desktop-macOS-'
const archives = releases.filter(n=>n.startsWith(prefix) && n.endsWith('.zip'))
const macZip=archives.find(n=>n.includes(process.arch==='x64'?'x86_64':process.arch)) || archives[0]
assert.ok(macZip,'请先运行 npm run dist:mac')
await mkdir('.artifacts',{recursive:true})
const work = await mkdtemp(resolve('.artifacts/release-'))
const run = (cmd,args,cwd=work,opts={})=>execFileSync(cmd,args,{
  cwd,encoding:'utf8',timeout:120000,maxBuffer:1<<24,...opts
})
const at = (folder,...parts) => join(work,folder,...parts)
const check = async (p,q) => {
  const a=await readFile(p), b=await readFile(q)
  assert.ok(a.equals(b),p+' 与 '+q+' 不一致')
}
for(const [dir,zip] of Object.entries({mac:macZip,rt:'FenAtlas-ThreeRT.zip',web:'FenAtlas-web.zip',src:'FenAtlas-source.zip'})) {
  await mkdir(at(dir))
  run('ditto',['-x','-k',join(dist,zip),at(dir)])
}
const license=await readFile(at('src','LICENSE'),'utf8')
for (const p of [at('web','NOTICE.txt'),at('rt','NOTICE.txt'),at('web','index.html')]){
  assert.ok((await readFile(p,'utf8')).includes(license),p+' 缺少项目许可')
}
const manifest = await read(at('rt','files.json'))
assert.equal(manifest.id,meta.id)
assert.equal(manifest.version,meta.version)
assert.equal(manifest.build,meta.build)
assert.equal((await read(at('src','package.json'))).version,meta.version)
for(const file of ['assets/vessels.webp','assets/tableware.webp','assets/servings.webp','assets/previews.webp']) {
  assert.ok(manifest.files[file],file+' 未进入 ThreeRT 发布清单')
}
assert.equal(manifest.renderer,'hybrid')
assert.equal(manifest.entry,'game.js')
const assets=new Set()
for(const [path,record] of Object.entries(manifest.files)) {
  const data = await readFile(at('rt',path))
  assert.equal(record.bytes,data.length,path)
  assert.equal(record.sha256,createHash('sha256').update(data).digest('hex'),path)
  if (path.startsWith('assets/')) {
    await check(at('rt',path),at('src',path))
    assets.add(record.sha256)
  }
}
console.log('✓ ThreeRT 发布包已解压，核对了 '+Object.keys(manifest.files).length+' 个文件的长度和摘要')
const unpacked=at('mac',app)
const exe=bundleApp ? join(unpacked,'Contents','MacOS') : unpacked
const bin=join(exe,'threert-hybrid')
run('codesign',['--verify','--strict','--deep',bundleApp ? unpacked : bin])
const resources=bundleApp ? join(unpacked,'Contents','Resources') : unpacked
if (bundleApp) assert.deepEqual(await readdir(exe),['threert-hybrid'])
const desktop=await read(resources,'app.json')
assert.equal(desktop.id,meta.id)
assert.equal(desktop.version,meta.version)
assert.equal(desktop.build,meta.build)
assert.deepEqual(new Set(await readdir(join(resources,'_assets'))),assets)
for(const part of ['runtime.js','sample.js','hud.js','app.json','_assets']) {
  const target=await realpath(join(resources,part))
  assert.equal(target,join(resources,part))
}
assert.ok((await readFile(join(resources,'NOTICE.txt'),'utf8')).includes(license))
assert.ok(!(await readFile(bin)).includes('/Users/'),'发布的二进制文件含本机用户目录')
const shot=at('mac','scene.png')
run(bin,['--size','1280x800@1','--shot',shot],at('mac'),{stdio:['ignore','pipe','pipe']})
const png=await readFile(shot)
assert.equal(png.subarray(1,4).toString(),'PNG')
assert.equal(png.readUInt32BE(16),1280)
assert.equal(png.readUInt32BE(20),800)
assert.ok(png.length>100000,'原生截图异常小 '+png.length)
console.log('✓ 解压后本机签名及资源路径有效，已从独立目录启动并输出 1280 × 800 原生图形层')
for (const part of ['README.md','package.json','package-lock.json','data/i18n/dishes.json','data/i18n/scripts.json','data/i18n/terms.json','data/i18n/pairs.json','data/i18n/messages.json','data/i18n/graph.json','data/dishes.json','data/sources.json', 'data/connections.json',
  'threert.json','tsconfig.json','data/vessels.json','data/servings.json','assets/servings.webp','assets/previews.webp','src/specialties.ts','src/previews.ts','docs/field-notes.md','src/serveware.ts','assets/tableware.webp','assets/vessels.webp',
  'docs/lift.webp','src/pickup.ts','src/serving.ts','src/stock.ts','src/warmth.ts','tests/serving.test.ts','tests/serving.mjs',
  'src/side.ts','src/overview.ts','docs/tableware.md','docs/guangxi-bowls.png','docs/liuzhou-bowls.png','docs/liuzhou-basin.png','scripts/vessels.mjs','scripts/tableware-scene.ts','scripts/tableware.mjs',
  'scripts/showcase.mjs','scripts/demo.mjs','scripts/score.mjs','scripts/film.mjs','scripts/site.mjs','tests/site.mjs','tests/vessels.mjs','tests/previews.mjs','tests/expansion.test.ts',
  'src/share.ts','src/intent.ts','tests/native.mjs','tests/share.test.ts','tests/sharing.mjs','scripts/share-pages.mjs','scripts/card-scene.ts','scripts/cards.mjs',
  'site/index.html','site/tour.css','site/links.css','site/chapters.js','site/tour.js','LICENSE']) {
  await check(at('src',part),resolve(part))
}
for(const poster of ['guangxi-bowls.png','liuzhou-bowls.png']){
  await check(at('src','docs',poster),join(dist,poster))
}
const guide=await readFile(at('src','docs','tableware.md'),'utf8')
const rows=guide.split('\n').filter(line=>line.startsWith('| '))
const daily=(await read(at('src','data','servings.json'))).filter(v=>v.dish)
const art=await read(at('src','data','vessels.json'))
// The two Guilin rolled-rim bowls have identical names and references.
// Match the actual destination, not just the first row with that name.
const linked=rows.flatMap(row=>{
  const link=row.match(/\[([^\]]+)\]\((https:\/\/[^ )]+\?view=vessel[^ )]*)\)/)
  return link?[{row,label:link[1],url:new URL(link[2])}]:[]
})
assert.equal(linked.length,daily.length+art.length)
for(const vessel of [...daily,...art]){
  const matches=linked.filter(({row,url})=>row.includes('| '+vessel.name+' |')&&row.includes(']('+vessel.url+')')
    && url.searchParams.get('bowl')===(vessel.dish?null:'art'))
  assert.equal(matches.length,1,'碗款、地址与来源必须唯一对应 '+vessel.name)
  const [{row,label,url}]=matches
  assert.equal(url.origin+url.pathname,publicOrigin+'/')
  assert.equal(url.searchParams.get('view'),'vessel')
  assert.equal(decodeURIComponent(url.hash.slice(1)),label)
  assert.ok(byName.has(label),label)
  if(vessel.dish)assert.equal(label,vessel.dish,vessel.dish+' 碗谱指向其他菜品')
  else assert.equal(designFor(byName.get(label)).area,vessel.area,vessel.name+' 碗谱指向其他创作')
  for(const link of [vessel.photo,vessel.extra].filter(Boolean)){
    assert.ok(row.includes(']('+link+')'),vessel.name+' 碗谱缺少补充资料')
  }
}
console.log('✓ 对照图与源码包一致，逐行核对了 '+daily.length+' 例用碗和 '+art.length+' 款创作的链接')
const listing=await readdir(at('src'))
for(const name of ['.tools','.artifacts','.threert','.git','node_modules']) assert.ok(!listing.includes(name),name)
const npm = (...args) => run('npm',args,at('src'),{timeout:180000})
npm('ci','--prefer-offline','--no-audit','--no-fund')
npm('run','check')
npm('test')
npm('run','build')
npm('run','site')
assert.ok(!(await readdir(at('src','dist','site'))).includes('tour'),'无视频的源码包不应生成播放器')
for(const part of ['index.html','atlas.json','graph.json','graph.en.json','graph.zh-TW.json','NOTICE.txt']) {
  await check(at('web',part),join(dist,part))
  await check(at('src','dist',part),at('web',part))
}
console.log('✓ 源码包全新安装、类型检查、测试及重建成功，离线文件和图谱数据逐字节一致')
console.log('运行解压版本的 ThreeRT 交互验证')
run(process.execPath,['tests/native.mjs','1280x800@2'],process.cwd(),{
  env:{...process.env,ATLAS_DESKTOP:resources,ATLAS_BINARY:bin},stdio:'inherit',timeout:135000,
})
await rm(work,{recursive:true,force:true})
console.log('✓ 四个压缩包验证完成')
