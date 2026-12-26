import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { headless } from './chrome.mjs'
import { logo } from '../src/icons.ts'
import { macHost } from './mac-host.mjs'

const game=JSON.parse(await readFile('threert.json','utf8'))
const desktop=resolve('.threert/desktop')
const staged=resolve('.threert/package')
const sdk=resolve(process.env.THREERT_ROOT || '.tools/ThreeRT')
const dest=resolve('dist')
const app=game.name+'.app'
const bin='threert-hybrid'
const run=(cmd,args,cwd=process.cwd())=>execFileSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:1<<24})
const exists=name=>existsSync(name)
const tag=(v)=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
assert.equal(process.platform,'darwin','请在 macOS 上打包')
assert.ok(exists(join(desktop,bin)),'请先运行 npm run desktop')
assert.ok(exists(join(dest,'index.html')) && exists(join(staged,'files.json')),'请先构建网页和 ThreeRT 发布包')
const bundleApp=process.argv.includes('--app')
const host=bundleApp ? await macHost(sdk) : join(desktop,bin)
const arch=run('lipo',['-archs',host]).trim().replaceAll(' ','-')
await mkdir('.artifacts',{recursive:true})
const stage=await mkdtemp(resolve('.artifacts/package-'))
const product=bundleApp ? app : 'FenAtlas-Desktop'
const folder=join(stage,product)
const contents=join(folder,'Contents')
const resources=bundleApp ? join(contents,'Resources') : folder
const executable=bundleApp ? join(contents,'MacOS') : folder
const iconset=join(stage,'Atlas.iconset')
const notices=await Promise.all([join(dest,'NOTICE.txt'),join(sdk,'LICENSE'),join(sdk,'THIRD_PARTY_NOTICES.md')].map(f=>readFile(f,'utf8')))
await Promise.all([resources,executable,iconset].map(path=>mkdir(path,{recursive:true})))

async function icon() {
  const file=join(stage,'Atlas.png')
  const browser=await headless()
  try {
    const page=await browser.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1})
    await page.setContent('<style>body{margin:0;display:grid;place-items:center;height:100vh}svg{width:914px;color:#b33724;transform:rotate(-3deg);filter:drop-shadow(0 17px 13px #2c100d40)}</style>'+logo)
    await page.screenshot({path:file,omitBackground:true})
  } finally { await browser.close() }
  for (const size of [16,32,128,256,512]) {
    for (const scale of [1,2]) {
      const px=String(size*scale)
      const out=join(iconset,'icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png')
      run('sips',['--resampleHeightWidth',px,px,file,'--out',out])
    }
  }
  run('iconutil',['--convert','icns',iconset,'--output',join(resources,'Atlas.icns')])
}

await writeFile(join(resources,'NOTICE.txt'),notices.join('\n\n'))
if (bundleApp) {
  const plist=`<?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
  <plist version="1.0"><dict>
    <key>CFBundleName</key><string>${tag(game.name)}</string>
    <key>CFBundleDisplayName</key><string>${tag(game.name)}</string>
    <key>CFBundleIdentifier</key><string>${tag(game.id)}</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
    <key>CFBundleShortVersionString</key><string>${tag(game.version)}</string>
    <key>CFBundleVersion</key><string>${game.build}</string>
    <key>CFBundleExecutable</key><string>${bin}</string>
    <key>CFBundleDevelopmentRegion</key><string>zh_CN</string>
    <key>CFBundleIconFile</key><string>Atlas.icns</string>
    <key>NSHighResolutionCapable</key><true/>
    <key>NSPrincipalClass</key><string>NSApplication</string>
    <key>NSSupportsAutomaticGraphicsSwitching</key><true/>
  </dict></plist>
  `
  await writeFile(join(contents,'Info.plist'),plist)
  run('plutil',['-lint',join(contents,'Info.plist')])
  await icon()
}
await copyFile(host,join(executable,bin))
// Keep Mach-O code in MacOS and all scripts and images in Resources.
const manifest=JSON.parse(await readFile(join(staged,'files.json'),'utf8'))
const snapshot=await readFile(join(desktop,'sample.js'))
for(const part of ['runtime.js','sample.js','hud.js','app.json','_assets']) {
  if (part==='_assets') {
    // The host's local build cache can contain resources from older builds.
    await mkdir(join(resources,part))
    for(const [file,{sha256}] of Object.entries(manifest.files)) {
      if (!file.startsWith('assets/')) continue
      assert.ok(snapshot.includes(sha256),'请重新构建 ThreeRT 桌面程序和发布包 · '+file)
      const asset=join(desktop,part,sha256)
      assert.deepEqual(await readFile(asset),await readFile(file),file)
      await copyFile(asset,join(resources,part,sha256))
    }
  } else await copyFile(join(desktop,part),join(resources,part))
}
if (bundleApp) run('codesign',['--force','--sign',process.env.FENATLAS_SIGN_IDENTITY || '-',folder])
run('codesign',['--verify','--deep','--strict',bundleApp ? folder : join(folder,bin)])
const zipApp=(bundleApp?'FenAtlas-macOS-':'FenAtlas-Desktop-macOS-')+arch+'.zip'
run('ditto',['-c','-k','--sequesterRsrc','--keepParent',folder,join(stage,zipApp)])
const zipRT='FenAtlas-ThreeRT.zip'
run('zip',['-q','-r',join(stage,zipRT),'files.json','game.js','index.html','assets'],staged)
await writeFile(join(stage,'NOTICE.txt'),notices.join('\n\n'))
run('zip',['-q',join(stage,zipRT),'NOTICE.txt'],stage)
const zipWeb='FenAtlas-web.zip'
run('zip',['-q',join(stage,zipWeb),'index.html','atlas.json','graph.json','graph.en.json','graph.zh-TW.json','NOTICE.txt'],dest)
const releases=[zipApp,zipRT,zipWeb]

if (exists('README.md')) {
  const zipSource='FenAtlas-source.zip'
  run('zip',['-q','-r',join(stage,zipSource),'README.md','LICENSE','site','index.html','threert.json','tsconfig.json',
    'package.json','package-lock.json','.gitignore','assets','data','docs','scripts','src','tests','-x','*/.DS_Store'])
  releases.push(zipSource)
}
for(const name of releases) {
  run('unzip',['-tq',join(stage,name)])
  await rename(join(stage,name),join(dest,name))
  console.log(name,((await stat(join(dest,name))).size/1048576).toFixed(2),'MiB')
}
if(exists(join(dest,product))) {
  // Replace only this program's own build output.
  const old=join(dest,product)
  const id=bundleApp
    ? run('plutil',['-extract','CFBundleIdentifier','raw',join(old,'Contents','Info.plist')]).trim()
    : JSON.parse(await readFile(join(old,'app.json'),'utf8')).id
  assert.equal(id,game.id)
  await rename(old,join(stage,'previous'))
}
await rename(folder,join(dest,product))
run('codesign',['--verify','--deep','--strict',bundleApp ? join(dest,product) : join(dest,product,bin)])
for (const preview of ['preview','regions','catalogue','guangxi','guangxi-index','comparison','inspect','english','traditional','orbit','mobile','place-index','mobile-index','guilin-en','nanning-zh-TW','macro','vessel','gallery','all-bowls','creative-bowls','bamboo']) {
  const f=preview+'.png'
  if(exists(join('.artifacts',f))) await copyFile(join('.artifacts',f),join(dest,f))
}
for(const f of ['guangxi-bowls.png','liuzhou-bowls.png'])await copyFile(join('docs',f),join(dest,f))
await rm(stage,{recursive:true,force:true})
console.log(product,'· 本机签名校验通过')
