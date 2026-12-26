// Re-use actual rendered glyph sizes, then check every projected label at rest.
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {headless} from '../scripts/chrome.mjs'
import { sizes } from './viewports.mjs'
import {strict as assert} from 'node:assert'
const js=(await build({stdin:{contents:`
  export {chopstick} from './src/strands.ts'
  export {formOf} from './src/food.ts'
  export {servingScale} from './src/serveware.ts'
  export {pair} from './src/side.ts'
  export {vesselFor} from './src/vessels.ts'
  export {layout,newView} from './src/layout.ts'
  export {dishes} from './src/atlas.ts'
  export {nodeMarkup} from './src/content.ts'
  export {setLocale} from './src/i18n.ts'
  export {arrange,eye,targets} from './src/space.ts'`,resolveDir:process.cwd()},format:'iife',globalName:'chart',bundle:true,write:false})).outputFiles[0].text
const browser=await headless()
try{
  const font=(await readFile('assets/title.woff2')).toString('base64')
  const css=(await readFile('assets/style.css','utf8')).replace('"./title.woff2"','"data:font/woff2;base64,'+font+'"')
  const page=await browser.newPage({offline:true})
  await page.setContent('<!doctype html><html class="gpu" lang="zh-CN" data-view="graph"><style>'+css+'</style><main id="app" class="has-panel"><div id="points"></div></main></html>')
  await page.addScriptTag({content:js})
  await page.evaluate(()=>document.fonts.load("16px Atlas"))
  const failures=[]
  let count=0
  for(const target of sizes) {
    const [width,height]=target.split('x').map(Number)
    await page.setViewportSize({width,height})
    const each=await page.evaluate(()=>{
      const {layout,newView,dishes,nodeMarkup,setLocale,arrange,eye,targets}=chart
      const p=document.querySelector('#points')
      const models=dishes.map(d=>{
        const plan=layout(innerWidth,innerHeight,true,d,dishes)
        const table=arrange(plan,false)
        return {plan,table,view:newView()}
      })
      const box=models[0].plan.box
      for (const key of ['left','gap','header','side']) document.documentElement.style.setProperty('--'+key,box[key]+'px')
      const results=[]
      for (const lang of ['zh-CN','zh-TW','en']){
        setLocale(lang)
        const key=n=>[n.kind,n.label,n.size,n.font].join('/')
        const memo=new Map()
        for(const {plan} of models) for(const n of plan.nodes) {
          if(!memo.has(key(n)))memo.set(key(n),n)
        }
        p.innerHTML=Array.from(memo.values(),n=>nodeMarkup(n)).join('')
        const bounds=new Map()
        const items=Array.from(p.children)
        const span=document.createRange()
        let i=0
        for(const [k,n] of memo){
          const el=items[i++]
          const title=n.kind==='facet'?el.querySelector('span'):el.querySelector('strong')
          span.selectNodeContents(title)
          const text=span.getBoundingClientRect()
          const r=title.getBoundingClientRect()
          bounds.set(k,n.kind==='dish'?{w:text.width,h:text.height,dy:text.y-r.y}:{w:r.width,h:r.height,dy:0})
        }
        let bad=0
        const counts={},examples={}
        for(const {plan,table,view} of models){
          const areas=[]
          let error=false
          const column=targets(table,eye(table,view),view)
          for(const {node:n,x,y,r,labelY,offset,hub,hidden,caption,main} of column){
            if(hidden||!caption)throw Error('Missing initial target '+n.label+' '+innerWidth+' '+innerHeight)
            const {w,h,dy}=bounds.get(key(n))
            const mid=Math.round(x)+offset
            const top=hub?Math.round(y)-h/2:Math.round(y)+labelY-y+dy
            areas.push({id:n.id,tag:n.label,l:mid-w/2,t:top,r:mid+w/2,b:top+h})
            if(!main&&!hub)areas.push({id:n.id+'-bowl',tag:n.label,l:x-.59*r,t:y-r*.5,r:x+.59*r,b:y+r*.51,art:true})
          }
          const problem=(key,message)=>{
            counts[key]=(counts[key]??0)+1
            if(!examples[key])examples[key]=plan.focus.label+' '+message
            error=true
          }
          for(let i=0;i<areas.length;i++){
            const a=areas[i]
            if(!a.art&&(a.l<0||a.r>box.left+1||a.t<box.top-14||a.b>innerHeight-box.bottom+9)){
              problem('edge-'+a.id,a.tag+' '+[a.l,a.t,a.r,a.b].map(Math.round).join(','))
            }
            for(const b of areas.slice(i+1)){
              if(a.art&&b.art||b.id===a.id+'-bowl')continue
              const dx=Math.min(a.r,b.r)-Math.max(a.l,b.l),dy=Math.min(a.b,b.b)-Math.max(a.t,b.t)
              if(dx>1.2&&dy>1.2)problem(a.id+'-'+b.id,a.tag+' '+b.tag+' '+Math.round(dx)+'x'+Math.round(dy))
            }
          }
          // Include the shaft thickness plus two CSS pixels of daylight.
          // At rest each straight shaft projects to a line segment. Clip it
          // to the width of each real text box and compare the vertical span.
          if(['strands','ribbons'].includes(chart.formOf(plan.focus.dish))){
            const cam=eye(table,view)
            const {yaw,drop}=table.serving
            const c=Math.cos(yaw),s=Math.sin(yaw)
            const v=chart.vesselFor(plan.focus.dish)
            const scale=chart.servingScale(v)
            const paired=v.shape==='pair'&&v.kind!=='art'
            for(const side of [-1,1]){
              const shaft=u=>{
                const [x,y,z]=chart.chopstick(u,side)
                return cam.project({x:(x*c+z*s+(paired?chart.pair.mainX:0))*scale,y:(y-drop)*scale,z:(z*c-x*s+(paired?chart.pair.mainZ:0))*scale})
              }
              const a=shaft(-.316),b=shaft(1.518)
              for(const label of areas){
                if(label.art||label.id==='focus')continue
                const margin=Math.max(a.scale,b.scale)*scale*.034+2
                const start=Math.max(a.x,label.l-margin),end=Math.min(b.x,label.r+margin)
                const height=x=>a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)
                const lo=Math.min(height(start),height(end)),hi=Math.max(height(start),height(end))
                if(start<=end&&label.b>lo-margin&&label.t<hi+margin)
                  problem('sticks-'+label.id,label.tag+' '+Math.ceil(Math.min(label.b-lo,hi-label.t)+margin))
              }
            }
          }
          if(error)bad++
        }
        results.push({lang,total:models.length,bad,errors:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,[v,examples[k]]]))})
      }
      return results
    })
    for(const {lang,total,bad,errors} of each) {
      if(bad){console.log(target,lang,bad,JSON.stringify(errors));failures.push([target,lang,bad])}
      count+=total
    }
  }
  assert.deepEqual(failures,[])
  console.log('✓ '+count+' 个 3D 初始布局的三语文字、节点边界与筷子投影')
}finally{await browser.close()}
