import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { headless } from '../scripts/chrome.mjs'
import { sizes } from './viewports.mjs'
const script=(await build({stdin:{contents:"export {setLocale} from './src/i18n.ts'; export {layout,englishPlane} from './src/layout.ts'; export {dishes} from './src/atlas.ts'; export {nodeMarkup} from './src/content.ts'",resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'chart',write:false})).outputFiles[0].text
const browser=await headless()
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const font=(await readFile('assets/title.woff2')).toString('base64')
  const css=(await readFile('assets/style.css','utf8')).replace('"./title.woff2"','"data:font/woff2;base64,'+font+'"')
  await page.setContent('<!doctype html><html lang="zh-CN"><style>'+css+'</style><main id="app"><div id="points"></div></main></html>')
  await page.addScriptTag({content:script})
  await page.evaluate(async()=>{await document.fonts.load("16px Atlas")})
  let checked=0
  const failures=[]
  for(const target of sizes) {
    const [width,height]=target.split('x').map(Number)
    await page.setViewportSize({width,height})
    for(const lang of ['zh-CN','zh-TW','en']){
      const results=await page.evaluate(lang=>{
        const {dishes,layout,nodeMarkup,setLocale,englishPlane}=chart
        setLocale(lang)
        document.documentElement.dataset.view='flat'
        document.documentElement.style.setProperty('--left', layout(innerWidth,innerHeight,true,dishes[0],dishes).box.left+'px')
        // Measure actual glyphs at this size once, then reuse their local boxes.
        // Allow transparent corners and label padding, never text colliding with text.
        const problems={}, example={}, p=document.querySelector('#points'), cache=new Map()
        let count=0
        for(const root of dishes){
          const base=layout(innerWidth,innerHeight,true,root,dishes)
          const plan=lang==='en'?englishPlane(base):base
          const boxes=[]
          for (const n of plan.nodes){
            const key=[n.kind,n.label,n.size,n.font,n.offset].join()
            if (!cache.has(key)) {
              p.innerHTML=nodeMarkup(n)
              const element=p.firstElementChild
              const x=element.offsetWidth/2, y=element.offsetHeight/2
              const calc=(el,part,px,py)=>{
                const r=el.getBoundingClientRect()
                return {part,left:r.left-x+px,top:r.top-y+py,right:r.right-x-px,bottom:r.bottom-y-py}
              }
              cache.set(key,n.kind==='facet'?[calc(element,'hub',1,2)]:[calc(element,'bowl',n.size*.074,n.size*.065),calc(element.querySelector('strong'),'label',n.kind==='focus'||lang==='en'?1:innerWidth<800?1:5,n.kind==='focus'||lang==='en'?1:3)])
            }
            for(const b of cache.get(key)){
              boxes.push({id:n.id,tag:n.label,part:b.part,left:b.left+n.x,top:b.top+n.y,right:b.right+n.x,bottom:b.bottom+n.y})
            }
          }
          let bad=false
          for (const [i,a] of boxes.entries()){
            const fail=(key,detail)=>{
              problems[key]=(problems[key]||0)+1
              if(!(key in example)) example[key]=root.name+':'+detail
              bad=true
            }
            const bot=innerHeight-plan.box.bottom+(plan.box.short?5:12)
            if(a.left<0 || a.right>plan.box.left+4 || a.top<plan.box.top-15 || a.bottom>bot) fail('edge-'+a.id,a.tag+' '+(a.bottom-bot).toFixed(0))
            for (const b of boxes.slice(i+1)){
              if(a.id===b.id || !['hub','label'].includes(a.part) && b.part==='bowl') continue
              const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left),dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
              if (dx>1.2 && dy>1.2) fail(a.id+'-'+b.id,a.tag+' '+b.tag+' '+Math.round(dx)+'×'+Math.round(dy))
            }
          }
          if(bad)count++
        }
        return [count,Object.entries(problems).map(([k,n])=>k+'='+n+' '+example[k])]
      },lang)
      if(results[0]){
        console.log(target,lang,results[0],results[1].map(x=>x.split(' ')[0]).join(' '))
        failures.push([target,lang,...results])
      }
    }
    checked++
  }
  if(failures.length) throw Error('检测到初始视图文字遮挡 '+JSON.stringify(failures))
  console.log('✓ '+checked+' 种窗口尺寸逐一检查每条记录的三语平面布局，未发现标签遮挡或越界')
} finally {await browser.close()}
