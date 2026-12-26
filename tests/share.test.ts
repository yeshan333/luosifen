import test from 'node:test'
import assert from 'node:assert/strict'
import { dishes } from '../src/atlas.ts'
import { cityLabel, languages, setLocale, titleOf, type Locale } from '../src/i18n.ts'
import { publicOrigin, tourPath, xIntent } from '../src/intent.ts'
import { dishIntent, dishSlug } from '../src/share.ts'
import { selectDesign } from '../src/vessels.ts'
import { detail } from '../src/content.ts'

test('每条粉食的三种分享链接都唯一，预填文案和目标页使用同一种语言',()=>{
  const urls=new Set()
  for(const lang of Object.keys(languages) as Locale[]){
    setLocale(lang)
    for(const dish of dishes){
      const slug=dishSlug(dish)
      assert.match(slug,/^[a-z0-9]+$/,dish.name)
      const intent=new URL(dishIntent(dish,'graph'))
      assert.equal(intent.origin+intent.pathname,'https://x.com/intent/tweet')
      assert.deepEqual([...intent.searchParams.keys()],['text','url'])
      const text=intent.searchParams.get('text')!
      assert.ok(text.startsWith(titleOf(dish)+' · '+cityLabel(dish)+'\n'),text)
      assert.ok(text.endsWith({'zh-CN':'#中国粉食图谱','zh-TW':'#中國粉食圖譜',en:'#FenAtlas'}[lang]))
      // A conservative character budget plus a space and a shortened link.
      assert.ok([...text].reduce((n,c)=>n+(c.codePointAt(0)!>255?2:1),24)<=280,text)
      const address=intent.searchParams.get('url')
      assert.equal(address,publicOrigin+'/s/'+lang.toLowerCase()+'/'+slug+'/')
      assert.ok(!urls.has(address),dish.name)
      urls.add(address)
    }
  }
  setLocale('zh-CN')
  assert.equal(dishSlug(dishes[0]),'liuzhouluosifen')
  assert.equal(dishSlug(dishes[1]),'guilinmifen')
})

test('仅保留已知的视图和当前碗款，文案和嵌套链接均可无损解码',()=>{
  const dish=dishes[0]
  function link(view:string){return new URL(dishIntent(dish,view)).searchParams.get('url')!}
  const url=publicOrigin+'/s/zh-cn/liuzhouluosifen/'
  assert.equal(link('vessel&other=private'),url)
  for(const view of ['vessel','food','inspect','flat'])assert.equal(link(view),url+'?view='+view)
  selectDesign(dish.name,true)
  try {
    assert.equal(link('graph'),url+'?bowl=art')
    assert.equal(link('vessel'),url+'?view=vessel&bowl=art')
  }finally{selectDesign(dish.name,false)}
  const text='Rice & beans · 100% #嗦粉\n南宁 + 桂林'
  const post=new URL(xIntent(text,publicOrigin+tourPath('zh-TW',5)))
  assert.equal(post.searchParams.get('text'),text)
  assert.equal(post.searchParams.get('url'),publicOrigin+'/tour/zh-tw/5/')
})

test('网页通过普通外链打开 X，ThreeRT 提供复制入口，档案内不嵌入第三方脚本',()=>{
  const web=detail(dishes[0],new Set(),[])
  const native=detail(dishes[0],new Set(),[],true)
  assert.match(web,/<a class="share-x" href="https:\/\/x.com\/intent\/tweet\?[^"]+&amp;url=[^"]+" rel="noopener noreferrer" target="_blank">/)
  assert.match(native,/<button class="share-x" data-act="share-x">/)
  assert.doesNotMatch(native,/https:\/\/x\.com/)
  assert.doesNotMatch(web+native,/<script|<iframe/)
})
