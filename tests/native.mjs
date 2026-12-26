// Use ThreeRT's desktop DOM round-trip harness convention. The test injects a
// driver into an isolated copy of the built files, never into the release app.
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { once } from 'node:events'

import { keys } from '../src/atlas.ts'
import { served } from '../src/vessels.ts'
import { publicOrigin } from '../src/intent.ts'

const build = resolve(process.env.ATLAS_DESKTOP || '.threert/desktop')
const bin = process.env.ATLAS_BINARY || join(build,'threert-hybrid')
mkdirSync('.artifacts',{recursive:true})
const run = mkdtempSync(resolve('.artifacts/native-check-'))
for (const name of ['runtime.js','_assets']) cpSync(join(build,name), join(run,name),{recursive:true,dereference:true})

const waiter = function() {
  // Intercept only the clipboard boundary in this isolated ThreeRT process.
  // Leave the user's clipboard untouched and exercise both outcomes.
  let writes=0
  const capture=text=>{
    console.log('ATLAS DRAFT '+text)
    return ++writes===1?Promise.reject(new Error('Clipboard unavailable')):Promise.resolve()
  }
  navigator.clipboard.writeText=capture
  if(navigator.clipboard.writeText!==capture)throw Error('Clipboard capture unavailable')
  const field = document.createElement('input')
  field.id = 'result-log'
  field.type = 'text'
  field.style.position = 'fixed'
  field.style.left = '-300px'
  field.addEventListener('input',()=>{
    console.log('ATLAS ' + field.value)
    if (field.value.startsWith('FAIL')) __native.sys.exit(1)
    if (field.value.startsWith('PASS')) __native.sys.exit(0)
  })
  document.body.appendChild(field)
  setTimeout(()=>{ console.error('ATLAS timeout'); __native.sys.exit(1) },100000)
}
async function exercise(shopCount,legendCount) {
  const started = performance.now()
  const find = sel => document.querySelector(sel)
  const pause = ms => new Promise(resolve=>setTimeout(resolve,ms))
  const report = msg => {
    const field=find('#result-log')
    field.value=msg
    field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:msg}))
  }
  // ThreeRT defers frames but keeps input and timers alive when occluded.
  // Count only visible time toward an interaction. The overall watchdog and
  // all hit-test, zoom, frame and reset requirements remain in force.
  const visible=async()=>{
    const start=performance.now()
    if(find('#result-log'))report('Waiting for visible window')
    while(document.hidden && performance.now()-start<30000)await pause(100)
    if(document.hidden)throw Error('ThreeRT window remained hidden for 30s')
    return performance.now()-start
  }
  const wait = async (fn,msg) => {
    let limit=performance.now()+7000
    while(performance.now()<limit) {
      if(document.hidden){limit+=await visible();continue}
      if (fn()) return
      await pause(30)
    }
    throw Error(msg)
  }
  const check = (cond, msg)=>{ if(!cond) throw Error(msg) }
  const tap = async sel => {
    // The WebView receives the diagram and controls through asynchronous patches.
    // Use the actual hit target, after the same element is reachable twice.
    let previous=null, lastTarget=''
    let limit=performance.now()+7000
    while(performance.now()<limit) {
      if(document.hidden){previous=null;limit+=await visible();continue}
      const el=find(sel)
      el?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
      await pause(35)
      if (document.hidden || !el || find(sel)!==el || !el.isConnected) { previous=null; continue }
      const r=el.getBoundingClientRect()
      const x=r.left+r.width/2, y=r.top+r.height/2
      const target=document.elementFromPoint(x,y)
      lastTarget=JSON.stringify([target?.tagName,r.x,r.y,r.width,r.height])
      if (!target || !el.contains(target) || r.width<=0 || r.height<=0 || el.disabled) {
        previous=null
        continue
      }
      if(previous && previous.el===el && previous.x===x && previous.y===y) {
        report('TAP '+Math.round(performance.now()-started)+'ms '+document.visibilityState+' '+sel)
        target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:x,clientY:y}))
        return
      }
      previous={el,x,y}
    }
    throw Error('unreachable '+sel+' '+lastTarget)
  }
  try {
    await wait(()=>find('#result-log') && find('#node-focus') && find('.record'),'initial markup')
    await pause(650)
    const title = () => find('#detail h1')?.textContent
    const cover = () => getComputedStyle(find('.cover'),find('.plate-set') ? '::before' : null).backgroundImage
    const info = () => JSON.stringify([innerWidth,innerHeight,document.documentElement.className,document.documentElement.dataset.renderer,find('#detail').offsetWidth,find('header').offsetHeight,find('#node-focus').style.transform, cover().slice(0,40)])
    report('READY '+info())
    await wait(()=>document.documentElement.dataset.renderer==='threert','missing native GPU')
    check(title()==='柳州螺蛳粉','wrong initial dish')
    check(getComputedStyle(find('#node-focus .bowl')).display==='none','native GPU not presented '+info())
    check(getComputedStyle(find('.cover')).backgroundImage!=='none','cover missing')
    check(getComputedStyle(find('#detail')).position==='absolute','CSS missing')
    check(Math.abs(find('#detail').offsetWidth-Math.max(276,Math.min(404,Math.round(innerWidth*.261))))<=2, 'sheet size '+info())
    const language=async(lang,label)=>{
      await tap('header [data-act="language"]')
      await tap('#languages [data-v="'+lang+'"]')
      await wait(()=>title()===label && document.documentElement.lang===lang, 'locale '+lang+' '+title()+' '+document.documentElement.lang)
    }
    const orbitTarget=()=>find('#points [data-v="桂林米粉"]').style.transform
    // An occluded macOS window still processes DOM patches, but ThreeRT
    // deliberately suspends its frame callbacks. Require a visible window.
    await wait(()=>document.visibilityState==='visible','native window hidden before orbit')
    const legendClear=()=>{
      if(innerWidth<1121)return true
      const left=find('#tools').getBoundingClientRect().left
      const labels=Array.from(document.querySelectorAll('#legend span'),el=>el.getBoundingClientRect())
      return labels.length===legendCount&&labels.every(l=>l.width>0&&l.height>0&&l.right<=left-4&&l.bottom<=innerHeight)
    }
    await wait(legendClear,'legend overlaps controls in native graph')
    const startGrid=orbitTarget()
    check(find('#modes [data-v="graph"]').getAttribute('aria-pressed')==='true','default 3D')
    await tap('#tools [data-act="spin"]')
    await wait(()=>find('#tools [data-act="spin"]').getAttribute('aria-pressed')==='true' && orbitTarget()!==startGrid,'orbit matrix')
    await tap('#tools [data-act="spin"]')
    await tap('#tools .tool[data-act="reset"]')
    await wait(()=>orbitTarget()===startGrid,'return orbit')
    await tap('#modes [data-v="inspect"]')
    await wait(()=>document.querySelectorAll('#ingredients3d button:not([hidden])').length===6,'3D labels')
    // Read the actual WebView boxes, not the runtime's first-frame estimates.
    const labelsClear=()=>{
      const boxes=Array.from(document.querySelectorAll('.pin:not([hidden]) span'),el=>el.getBoundingClientRect())
      const bars=['header','#toolbar','.lens-controls','#tools','#detail'].map(q=>find(q).getBoundingClientRect())
      return boxes.length===6&&boxes.every((r,i)=>r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
        ![...boxes.slice(i+1),...bars].some(b=>r.left<b.right&&b.left<r.right&&r.top<b.bottom&&b.top<r.bottom))
    }
    await wait(labelsClear,'all six ingredient labels clear of controls')
    const serving=()=>document.documentElement.dataset.serving
    const frameAtRest=find('#node-focus').style.transform
    await tap('#lens [data-act="lift"]')
    await wait(()=>serving()==='lift'&&getComputedStyle(find('#ingredients3d')).visibility==='hidden','native lift')
    check(find('#node-focus').style.transform===frameAtRest,'chopsticks moved the camera')
    if(find('#lens [data-act="lift"]').getAttribute('aria-pressed')==='true')await tap('#lens [data-act="lift"]')
    await wait(()=>serving()==='idle'&&getComputedStyle(find('#ingredients3d')).visibility==='visible','native lift did not settle')
    check(document.documentElement.dataset.renderer==='threert'&&find('#node-focus').style.transform===frameAtRest,'native GPU after lift')
    await wait(labelsClear,'labels after lift')
    await tap('#ingredients3d [data-v="ingredient:酸笋"]')
    await wait(()=>find('#detail .matches [data-v="南宁老友粉"]'),'bamboo relation')
    await tap('#detail [data-act="detail"]')
    await wait(()=>title()==='柳州螺蛳粉','restore detail')
    await tap('#tools [data-act="in"]')
    await wait(()=>find('#percent').textContent==='120%','inspect zoom')
    await language('en','Liuzhou Luosifen')
    check(find('#percent').textContent==='120%','zoom retained')
    check(find('#modes [data-v="inspect"]').getAttribute('aria-pressed')==='true','inspect retained')
    await wait(()=>find('#ingredients3d:not([hidden]) [data-v="ingredient:酸笋"]')?.textContent==='Pickled bamboo','english ingredient')
    await wait(labelsClear,'English labels clear after zoom and language change')
    await tap('#tools [data-act="pins"]')
    await wait(()=>find('#ingredients3d').hidden,'hide labels')
    await language('zh-TW','柳州螺螄粉')
    check(find('#ingredients3d').hidden,'hidden state retained')
    await tap('#tools [data-act="pins"]')
    await wait(()=>find('#ingredients3d:not([hidden]) [data-v="ingredient:酸笋"]')?.textContent==='酸筍','traditional Chinese')
    await language('zh-CN','柳州螺蛳粉')
    const lens=()=>document.documentElement.dataset.lens
    const initial=()=>find('#node-focus').style.transform
    const beforeZoom=initial()
    await tap('#lens [data-act="macro"]')
    await wait(()=>lens()==='food' && find('#stop-title').textContent==='圆粉' &&
      find('#stop-count').textContent==='1 / 6' && find('#percent').textContent==='204%' &&
      find('#ingredients3d').hidden && initial()!==beforeZoom,'close-up did not zoom to the noodles')
    await tap('#lens [data-act="step"][data-v="1"]')
    await wait(()=>find('#stop-title').textContent==='螺汤'&&find('#percent').textContent==='282%','next focus')
    await tap('#lens [data-act="step"][data-v="1"]')
    await wait(()=>find('#stop-title').textContent==='酸笋','focus on bamboo')
    await language('zh-TW','柳州螺螄粉')
    check(find('#stop-title').textContent==='酸筍' && find('#stop-count').textContent==='3 / 6','translated focus lost')
    await tap('#lens [data-act="vessel"]')
    await wait(()=>lens()==='vessel' && find('.design-card strong').textContent==='柳州鐵盆' &&
      getComputedStyle(find('.design-card .shop-photo')).backgroundImage!=='none','Liuzhou metal basin')
    await tap('#lens [data-act="design"]')
    await wait(()=>find('.vessel-info [data-act="copy-vessel"][data-v="url"]')?.textContent.includes('lzgd.com.cn') &&
      find('.vessel-info [data-act="copy-vessel"][data-v="extra"]')?.textContent.includes('gxnews.com.cn'),'local serving sources')
    await tap('[data-act="collection"]')
    await wait(()=>document.querySelectorAll('.gallery [data-set="shop"]').length===shopCount &&
      getComputedStyle(find('.gallery .shop-photo')).backgroundImage!=='none','missing serving gallery')
    check(find('.gallery [aria-current="true"]').dataset.v==='柳州螺蛳粉','wrong serving')
    await tap('.gallery [data-v="柳州螺蛳粉"]')
    await wait(()=>find('#modal').hidden && lens()==='vessel','selected basin did not open')
    await tap('#lens [data-act="design"]')
    await tap('.vessel-info [data-act="swap-vessel"]')
    await wait(()=>lens()==='vessel' && find('.design-card strong').textContent==='柳江紫荊' &&
      getComputedStyle(find('.design-card .design')).backgroundImage!=='none','Liuzhou vessel swatch')
    await tap('#lens [data-act="design"]')
    await wait(()=>find('.vessel-info [data-act="copy-vessel"]')?.textContent.includes('news.cn'),'native ceramic reference')
    await tap('[data-act="dismiss"]')
    await tap('#lens [data-act="bowls"]')
    await wait(()=>document.querySelectorAll('.gallery [data-act="pick-bowl"]').length===48 &&
      getComputedStyle(find('.gallery .portrait')).backgroundImage!=='none','missing gallery')
    check(find('.gallery [aria-current="true"]').dataset.v==='柳州螺蛳粉','wrong active bowl')
    await tap('.gallery [data-v="柳州螺蛳粉"]')
    await wait(()=>find('#modal').hidden && lens()==='vessel','selected bowl did not open')
    await tap('#lens [data-act="design"]')
    await tap('.vessel-info [data-act="swap-vessel"]')
    await wait(()=>lens()==='vessel' && find('.design-card strong').textContent==='柳州鐵盆','restore steel basin')
    await tap('#lens [data-act="overview"]')
    await wait(()=>lens()==='whole' && initial()===beforeZoom && find('#percent').textContent==='120%' &&
      !find('#ingredients3d').hidden,'restore the same view and labels')
    await language('zh-CN','柳州螺蛳粉')
    report('LENS OK')
    const sameWindow=find('#points [data-v="桂林米粉"]')
    await tap('#modes [data-v="flat"]')
    await wait(()=>document.documentElement.dataset.view==='flat' && !find('#node-focus').hidden,'2D')
    await tap('#modes [data-v="graph"]')
    await wait(()=>document.documentElement.dataset.view==='graph' && orbitTarget()===startGrid,'3D')
    report('SPATIAL OK')
    check(sameWindow===find('#points [data-v="桂林米粉"]'),'a size-neutral reflow replaced the click target')
    await tap('#points [data-v="桂林米粉"]')
    await wait(()=>title()==='桂林米粉','click new dish '+title())
    await tap('#detail [data-act="share-x"]')
    await wait(()=>find('#modal:not([hidden]) .copyable')?.textContent.startsWith('https://x.com/intent/tweet?'),'manual X draft')
    report('MANUAL '+find('#modal .copyable').textContent)
    await tap('#modal [data-act="dismiss"]')
    await wait(()=>find('#modal[hidden]'),'close manual X draft')
    await tap('#detail [data-act="share-x"]')
    await wait(()=>find('#notice.visible')?.textContent==='已复制 X 发帖链接，请在浏览器中打开','copied X draft')
    await tap('[data-act="sources"]')
    await wait(()=>find('#modal:not([hidden]) [data-act="copy"]'),'reference window')
    await tap('[data-act="dismiss"]')
    await wait(()=>find('#modal[hidden]'),'close reference window')
    await tap('#detail [data-act="compare"]')
    await wait(()=>find('.pair-head strong')?.textContent==='桂林米粉','comparison header')
    await tap('#modal [data-act="pair"][data-v="桂林原汤粉"]')
    await wait(()=>find('.pair-head:last-child strong')?.textContent==='桂林原汤粉','comparison partner')
    const other=find('#other-q')
    other.focus()
    other.value='思旺桥头粉'
    other.dispatchEvent(new InputEvent('input',{bubbles:true,data:other.value,inputType:'insertText'}))
    await wait(()=>find('#alternatives:not([hidden]) [data-v="思旺桥头粉"]'),'search another dish')
    await tap('#alternatives [data-v="思旺桥头粉"]')
    await wait(()=>find('.pair-head:last-child strong')?.textContent==='思旺桥头粉','searched partner')
    await tap('#modal [data-act="dismiss"]')
    await wait(()=>find('#modal[hidden]'),'close comparison')
    await tap('header [data-act="country"]')
    await wait(()=>document.querySelectorAll('.regional').length===34,'34 regions')
    await tap('header [data-act="catalog"]')
    await wait(()=>find('#catalog:not([hidden]) .card'),'catalog')
    await tap('#catalog [data-v="province:广西"]')
    await pause(600)
    report('REGION '+JSON.stringify([find('#catalog h1')?.textContent,document.querySelectorAll('#catalog .places [data-v^="city:"]').length,find('#toolbar')?.textContent.slice(0,54)]))
    await wait(()=>document.querySelectorAll('#catalog .places [data-v^="city:"]').length===15,'14 cities')
    await tap('.view-switch [data-act="index"]')
    await wait(()=>document.querySelectorAll('.place-index .index-line').length===14,'index cities')
    await wait(()=>find('.place-index [data-v="思旺桥头粉"]'),'index new entry')
    await tap('.view-switch [data-act="cards"]')
    await wait(()=>find('#catalog .card'),'return to cards')
    await tap('[data-v="city:南宁"]')
    await wait(()=>find('#catalog .card strong')?.textContent==='南宁老友粉','Nanning filter')
    await tap('#catalog .card>button')
    await wait(()=>title()==='南宁老友粉','catalog to graph')
    const q=find('#q')
    q.focus()
    if (!document.hasFocus()) q.dispatchEvent(new FocusEvent('focusin',{bubbles:true}))
    q.value='重庆酸辣粉'
    q.dispatchEvent(new InputEvent('input',{bubbles:true,data:q.value,inputType:'insertText'}))
    await wait(()=>find('#results:not([hidden]) [data-v="重庆酸辣粉"]'),'search')
    await tap('#results [data-v="重庆酸辣粉"]')
    await wait(()=>title()==='重庆酸辣粉','pick result')
    await tap('#tools [data-act="in"]')
    await wait(()=>find('#percent').textContent==='120%','zoom')
    await tap('#tools .tool[data-act="reset"]')
    await wait(()=>find('#percent').textContent==='100%','reset')
    check(cover()!=='none','alternative cover missing '+info())
    report('PASS '+info())
  } catch(e) {report('FAIL '+String(e))}
}
for(const [file,fn] of Object.entries({'sample.js':waiter, 'hud.js':exercise})) {
  writeFileSync(join(run,file), readFileSync(join(build,file),'utf8')+'\n;('+fn.toString()+')('+served.length+','+keys.length+');\n')
}
for (const size of process.argv.slice(2).length ? process.argv.slice(2) : ['1280x800@1','960x540@1','1280x800@2']) {
  const child=spawn(bin,['--window','--size',size,'--script',join(run,'sample.js'),'--runtime',join(run,'runtime.js')],{timeout:112000})
  let log=''
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk=>{
    const s=String(chunk)
    log+=s
    if (/ATLAS|error|overlay ready/i.test(s)) console.log(s.slice(0,700))
  })
  const [code] = await once(child,'exit')
  assert.equal(code,0,log.slice(-1050))
  assert.match(log,/ATLAS PASS/)
  const drafts=[...log.matchAll(/ATLAS DRAFT (\S+)/g)].map(m=>m[1])
  assert.equal(drafts.length,2)
  assert.equal(drafts[0],log.match(/ATLAS MANUAL (\S+)/)?.[1])
  assert.equal(drafts[0],drafts[1])
  const link=new URL(drafts[0])
  assert.equal(link.origin+link.pathname,'https://x.com/intent/tweet')
  assert.ok(link.searchParams.get('text').startsWith('桂林米粉 · 广西 · 桂林'))
  assert.equal(link.searchParams.get('url'),publicOrigin+'/s/zh-cn/guilinmifen/')
}
