import { locale, simplify, parseLocale, setLocale, startLocale, t } from './i18n.ts'
import { byName, cityOf, counterparts, dishes, inFilter, regionalMix, resolveAddress, search, sources, type Dish, type Facet, type Filter } from './atlas.ts'
import { selectDesign, vesselFor } from './vessels.ts'
import { gallery, vesselInfo, vesselName, catalogue, controlsBar, detail, legend, topbar, esc, help, mini, popover, relation, row, shell, sourceList, toolbar, tool, type Popup } from './content.ts'
import { compareResults, comparison, recommendations } from './compare.ts'
import { icon } from './icons.ts'
import { frame } from './layout.ts'
import { native } from './scene.ts'
import { Viewport } from './viewport.ts'
import { dishIntent } from './share.ts'

const $ = (id: string) => document.getElementById(id)!
const show = (id: string, on: boolean) => { $(id).hidden = !on }
const favoritesSlot = 'fen-atlas.favorites.1'
const saved = new Set<string>()
try {
  for (const key of JSON.parse(localStorage.getItem(favoritesSlot) || '[]')) if (byName.has(key)) saved.add(key)
} catch {}
function readLink() {
  if (!native) try { return decodeURIComponent(location.hash.slice(1)) } catch {}
  return ''
}

startLocale(native)
$('app').innerHTML = shell()
const graph = new Viewport()
let input = $('q') as HTMLInputElement
const previous: Dish[] = []
const initialLink = resolveAddress(readLink())
let root = byName.get(initialLink) || dishes[0]
const opening=native?null:new URLSearchParams(location.search)
if(opening?.get('bowl')==='art')selectDesign(root.name,true)
let filter: Filter = {}
let mode: 'graph' | 'country' | 'catalog' | 'favorites' = 'graph'
let popup: Popup | '' = ''
let expanded = false
let panel = true
let panelFilter: [Facet,string] | undefined
let query = ''
let indexed = false
let limit = 36
let searchHits: Dish[] = []
let highlight = -1
let toastHandle: ReturnType<typeof setTimeout>
const isMobile = () => innerWidth < 800
const listing = () => mode === 'favorites' || mode === 'catalog'
const filterOn = () => Object.values(filter).some(Boolean)
const available = (skip?: keyof Filter) => {
  const f = {...filter}
  if (skip) delete f[skip]
  if (skip === 'province') delete f.city
  return dishes.filter(d=>(mode!=='favorites' || saved.has(d.name)) && inFilter(d,f))
}
const pool = () => listing() && query ? search(query, available()) : available()
const setAddress = (value=root.name) => {
  if (native || readLink()===value) return
  try { history.replaceState(null,'','#'+value.split('/').map(encodeURIComponent).join('/')) } catch {}
}
function toast(msg: string) {
  clearTimeout(toastHandle)
  $('notice').textContent=msg
  $('notice').classList.add('visible')
  toastHandle=setTimeout(()=>$('notice').classList.remove('visible'),2000)
}

function renderPanel(keepScroll = false) {
  const el = $('detail')
  show('detail',mode==='graph' && panel)
  const dim = mode==='graph' && panel && isMobile() && expanded
  show('scrim',dim)
  el.classList.toggle('expanded',dim)
  if (mode!=='graph' || !panel) return
  const offset = keepScroll ? el.scrollTop : 0
  if (isMobile() && !expanded) {
    el.innerHTML = mini(root)
  } else if (panelFilter) {
    const [key,value] = panelFilter
    const matches = available().filter(d=>inFilter(d,{[key]:value})).sort((a,b)=>Number(b===root)-Number(a===root))
    const count = dishes.filter(d=>inFilter(d,{[key]:value})).length
    el.innerHTML = relation({key,value,matches,samples:[]},root,!filterOn(),count)
  } else {
    const list = graph.plan.list
    const samePlace = (d:Dish) => d.province===root.province && cityOf(d)===cityOf(root)
    const paired = root===dishes[0] ? [] : counterparts(root).map(pair=>pair.dish).filter(d=>inFilter(d,filter))
      .sort((a,b)=>Number(samePlace(b))-Number(samePlace(a)))
    const suggestions = [...new Set([...paired,...list[0].samples.slice(0,2), ...list[2].samples,
      ...list[1].samples, ...list[0].samples.slice(2), ...list[3].samples,...list[4].samples])].slice(0,3)
    el.innerHTML = detail(root, saved, suggestions, native, graph.shareView)
    graph.markIngredient()
  }
  el.scrollTop = offset
}
function renderToolbar() {
  $('toolbar').innerHTML = toolbar(filter, popup,listing(),!!previous.length)
  show('popup',!!popup)
  if (popup) {
    $('popup').className = 'float menu-' + popup
    $('popup').innerHTML = popover(popup,filter,skip=> listing() && query ? search(query, available(skip)) : available(skip))
    $('popup').scrollTop = 0
  }
}
function renderCatalog(reset = true) {
  const el = $('catalog')
  const offset = reset ? 0 : el.scrollTop
  const list=pool()
  const records = query || indexed || mode==='favorites' ? list : regionalMix(list,filter.province?'city':'province')
  el.innerHTML = catalogue(records,filter,saved,query,limit,mode==='favorites',search(query,available(filter.province?'city':'province')),indexed)
  el.scrollTop=offset
  if (mode==='catalog' && indexed && !query && Object.keys(filter).every(k=>k==='province'||k==='city')) {
    setAddress(filter.city ? filter.province+'/'+filter.city : filter.province || '全国')
  }
}
function render(preserve = false) {
  const box = frame(innerWidth,innerHeight,panel)
  const css = document.documentElement.style
  for (const [key,val] of Object.entries({header:box.header,side:box.side,gap:box.gap,left:box.left})) css.setProperty('--'+key,val+'px')
  $('app').classList.toggle('listing',listing())
  $('app').classList.toggle('country',mode==='country')
  show('toolbar',mode!=='country')
  $('app').classList.toggle('has-panel',panel)
  for (const key of ['graph','country','catalog','favorites']) {
    const btn = document.querySelector<HTMLElement>(`header [data-act="${key}"]`)!
    btn.setAttribute('aria-pressed',String(key===mode))
  }
  show('catalog',listing())
  show('map',!listing())
  show('legend',mode==='graph')
  show('tools',mode==='graph')
  renderToolbar()
  graph.sleep(listing())
  if (listing()) renderCatalog(!preserve)
  else {
    graph.set(panel,root,available(),preserve,mode==='country')
    const toggle = $('tools').querySelector<HTMLButtonElement>('[data-act="expand"]')!
    toggle.innerHTML = icon(panel?'expand':'collapse',19)
    toggle.title = t(panel ? '展开图谱' : '显示档案')
    toggle.setAttribute('aria-label',toggle.title)
  }
  renderPanel(preserve)
}
function closeSearch() {
  $('search-box').classList.remove('editing')
  show('results',false)
  input.value = ''
  highlight = -1
  input.blur()
}
function closePopup() {
  if (popup) { popup=''; renderToolbar() }
}
function updateResults() {
  const term = input.value.trim()
  highlight=-1
  searchHits = term ? search(term) : ['柳州螺蛳粉','桂林米粉','南宁老友粉','蒙自过桥米线','重庆酸辣粉'].map(n=>byName.get(n)!)
  $('results').innerHTML = `<div class="result-head">${term?t('匹配到 {n} 条',{n:searchHits.length}):t('从这些粉食开始')}</div>` +
    searchHits.slice(0,7).map(d=>row(d,'search-hit')).join('') +
    (searchHits.length ? `<button class="see-all" data-act="all-hits">${t(term?'在名录中查看全部结果':'浏览全国粉食名录')}${icon('go',16)}</button>` :
      `<p class="empty-search">${t('换个关键词试试，例如“桂林”或“酸笋”。')}</p>`)
  $('results').scrollTop=0
}
function openSearch() {
  languageMenu(false)
  closePopup()
  $('search-box').classList.add('editing')
  show('results',true)
  updateResults()
}
let returnFocus: HTMLElement | null = null
function dismiss() {
  show('modal',false)
  $('modal').innerHTML = ''
  returnFocus?.focus?.({preventScroll:true})
  returnFocus=null
}
function dialog(title: string, content: string, wide = false) {
  graph.spin(false)
  if ($('modal').hidden) returnFocus = document.activeElement as HTMLElement | null
  show('modal',true)
  $('modal').innerHTML=`<div class="dialog${wide?' wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-title"><h2>${esc(title)}</h2>${tool('dismiss','close',t('关闭窗口'))}</div>${content}</div>`
  $('modal').querySelector<HTMLButtonElement>('button')?.focus()
}
function openGallery(art=vesselFor(root).kind==='art'){
  const typed=($('bowl-query') as HTMLInputElement|null)?.value??''
  dialog(t('各地碗款'),gallery(root,art),true)
  const field=$('bowl-query') as HTMLInputElement
  const list=$('modal').querySelector<HTMLElement>('.gallery')!
  const groups=Array.from(list.querySelectorAll<HTMLElement>('.gallery-group'))
  const data=Array.from(list.querySelectorAll<HTMLButtonElement>('button'),b=>byName.get(b.dataset.v!)!)
  const update=()=>{
    const tokens=simplify(field.value).toLowerCase().trim().split(/\s+/).filter(Boolean)
    const hits=tokens.map(q=>({q,found:new Set(search(q,data,false))}))
    let total=0
    for(const group of groups){
      let n=0
      for(const b of group.querySelectorAll<HTMLButtonElement>('button')){
        const d=byName.get(b.dataset.v!)!,keywords=b.dataset.bowl!.toLowerCase()
        b.hidden=hits.some(({q,found})=>!found.has(d)&&!keywords.includes(q))
        if(!b.hidden)n++
      }
      group.hidden=!n
      group.querySelector('h3 small')!.textContent=t(art?'{n} 款':'{n} 例',{n})
      total+=n
    }
    show('no-bowls',!total)
    list.scrollTop=0
  }
  field.addEventListener('input',update)
  field.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing){
      event.preventDefault()
      list.querySelector<HTMLButtonElement>('button:not([hidden])')?.click()
    }
  })
  field.value=typed
  if(typed)update()
  else list.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView?.({block:'nearest'})
}
function compare(other?: Dish) {
  const choices = recommendations(root,graph.plan.list.flatMap(item=>item.samples))
  dialog(t('对比两碗'),comparison(root,other ?? choices[0],choices),true)
  const field = $('other-q') as HTMLInputElement
  const options = $('alternatives')
  let active = -1
  function offer(){
    active = -1
    options.hidden = false
    options.innerHTML = compareResults(field.value, root, choices)
    options.scrollTop=0
  }
  field.addEventListener('focus',offer)
  field.addEventListener('input',offer)
  field.addEventListener('keydown', e=>{
    if (e.isComposing) return
    if (e.key==='Escape' && !options.hidden) {
      e.stopPropagation()
      options.hidden=true
      field.blur()
      return
    }
    const items = Array.from(options.querySelectorAll<HTMLElement>('button'))
    if (!items.length) return
    if(e.key==='Enter') {
      e.preventDefault()
      compare(byName.get(items[Math.max(0,active)].dataset.v!))
    } else if(e.key==='ArrowUp'||e.key==='ArrowDown') {
      e.preventDefault()
      active=e.key==='ArrowUp'?(active<=0?items.length-1:active-1):(active+1)%items.length
      items.forEach((item,i)=>item.classList.toggle('hovered',i===active))
      items[active]?.scrollIntoView?.({block:'nearest'})
    }
  })
}
function panelState(open: boolean, full = false) {
  const changed = panel !== open
  panel = open
  expanded = full
  if (changed) render(graph.inDetail)
  else renderPanel()
}
function choose(d: Dish, push = true, global = false) {
  if (push && d!==root) {
    previous.push(root)
    if (previous.length>100) previous.shift()
  }
  root=d
  if (global || !inFilter(d,filter)) { filter={}; query='' }
  mode='graph'
  panel=true
  panelFilter=undefined
  expanded=false
  popup=''
  setAddress()
  render()
}
function showList(which: 'catalog' | 'favorites', term = '', f: Filter = filter) {
  mode=which
  popup=''
  query=term
  limit=36
  panelFilter=undefined
  expanded=false
  filter=f
  render()
}
function applyFilter(key?: keyof Filter, value = '') {
  if (!key) { filter={}; query='' }
  else {
    if (key==='province') delete filter.city
    if (value) filter[key]=value
    else delete filter[key]
  }
  limit=36
  popup=''
  panelFilter=undefined
  expanded=false
  if (listing()) render()
  else {
    const next = available()
    choose(next.includes(root)?root:next[0] || dishes[0],false)
  }
}
function save(name: string) {
  if (saved.has(name)) saved.delete(name)
  else saved.add(name)
  try { localStorage.setItem(favoritesSlot,JSON.stringify([...saved])) }
  catch { toast(t('当前环境只支持本次会话收藏')) }
  if (listing()) renderCatalog(false)
  else renderPanel(true)
}

function bindSearch() {
  input.addEventListener('focus',openSearch)
  input.addEventListener('input',updateResults)
  input.addEventListener('keydown',e=>{
    if (e.isComposing) return
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault()
      const rows = Array.from($('results').querySelectorAll<HTMLElement>('.result'))
      if (!rows.length) return
      highlight = e.key==='ArrowDown' ? (highlight+1)%rows.length : (highlight<=0 ? rows.length-1 : highlight-1)
      rows.forEach((r,i)=>r.classList.toggle('hovered',i===highlight))
      rows[highlight]?.scrollIntoView?.({block:'nearest'})
    } else if (e.key==='Enter' && searchHits.length) {
      e.preventDefault()
      const item = searchHits[Math.max(highlight,0)]
      closeSearch()
      choose(item,true,true)
    }
  })
}
bindSearch()
function languageMenu(open:boolean) {
  show('languages',open)
  document.querySelector('[data-act="language"]')!.setAttribute('aria-expanded',String(open))
}
function changeLanguage(value:string) {
  const next=parseLocale(value)
  languageMenu(false)
  if (!next) return
  const changed=next!==locale
  setLocale(next,true)
  if (changed) {
    if(!native)try {
      const url=new URL(location.href)
      if(url.searchParams.has('lang')) {
        url.searchParams.set('lang',next)
        history.replaceState(null,'',url.href)
      }
    } catch {}
    document.querySelector('header')!.innerHTML=topbar()
    input=$('q') as HTMLInputElement
    bindSearch()
    $('tools').innerHTML=controlsBar()
    $('legend').innerHTML=legend()
    $('detail').setAttribute('aria-label',t('粉食档案'))
    $('map').setAttribute('aria-label',t('关系图谱'))
    $('catalog').setAttribute('aria-label',t('粉食名录'))
    $('notice').classList.remove('visible')
    render(true)
  }
  document.querySelector<HTMLElement>('[data-act="language"]')?.focus?.({preventScroll:true})
}
function outsideLanguage(target:Element){
  if (!$('languages').hidden && !target.closest('#language')) languageMenu(false)
}
function dismissOutside(e:Event){
  const target=e.target
  if(!(target instanceof Element))return
  outsideLanguage(target)
  if (!$('modal').hidden && $('alternatives') && !target.closest('.swap-field, #alternatives')) {
    $('alternatives').hidden = true
  }
  if (!$('results').hidden && !target.closest('#search-box')) closeSearch()
  if (popup && !target.closest('#toolbar, #popup')) closePopup()
}
document.addEventListener('pointerdown',dismissOutside)
document.addEventListener('focusin',dismissOutside)
document.addEventListener('click',e=>{
  const target=e.target as Element
  outsideLanguage(target)
  if (target===$('modal')) { dismiss(); return }
  const item=target.closest<HTMLElement>('[data-act]')
  if (!item || item.hasAttribute('disabled')) return
  const {act,v=''} = item.dataset
  if (act!=='popup' && act!=='set') closePopup()
  const [k,value] = v.split(':')
  switch (act) {
    case 'language': languageMenu($('languages').hidden); break
    case 'lang': changeLanguage(v); break
    case 'home': previous.length=0; choose(dishes[0],false,true); break
    case 'graph': choose(root,false); break
    case 'country': mode='country'; popup=''; expanded=false; panelFilter=undefined; render(); break
    case 'country-dish': choose(byName.get(v)!,true,true); break
    case 'province': showList('catalog','',{province:v}); break
    case 'all': showList('catalog','',{}); break
    case 'catalog': showList('catalog',mode==='graph'?query:'',mode==='graph'?filter:{}); break
    case 'favorites': if(mode==='favorites') choose(root,false,true); else showList('favorites','',{}); break
    case 'save': save(v); break
    case 'popup': popup=popup===v?'':v as Popup; renderToolbar(); break
    case 'set': applyFilter(k as keyof Filter,value); break
    case 'clear': applyFilter(); break
    case 'clear-search': query=''; limit=36; renderCatalog(); break
    case 'index': case 'cards': indexed=act==='index'; renderCatalog(); break
    case 'at-city': filter.province=k; applyFilter('city',value); break
    case 'more-cards': limit+=36; renderCatalog(false); break
    case 'search': openSearch(); input.focus(); break
    case 'close-search': closeSearch(); break
    case 'search-hit': closeSearch(); choose(byName.get(v)!,true,true); break
    case 'all-hits': { const term=input.value.trim(); closeSearch(); showList('catalog',term,{}); break }
    case 'choose': choose(byName.get(v)!); break
    case 'prev': if(previous.length) choose(previous.pop()!,false); break
    case 'relation': panelFilter=[k as Facet,value]; panelState(true,true); break
    case 'catalog-relation': showList('catalog','',{[k]:value}); break
    case 'detail': panelFilter=undefined; panelState(true,true); break
    case 'close-panel': panelFilter=undefined; panelState(isMobile()); break
    case 'collapse': panelFilter=undefined; panelState(true); break
    case 'compare': compare(); break
    case 'pair': compare(byName.get(v)); break
    case 'pair-open': dismiss(); choose(byName.get(v)!); break
    case 'sources': dialog(t('资料出处'),sourceList(root,native)); break
    case 'share-x': {
      // ThreeRT's embedded view has no external browser launcher.
      const url=dishIntent(root,graph.shareView)
      const manual=()=>dialog(t('分享到 X'),`<p>${t('复制下方链接，在浏览器中打开即可编辑 X 帖子。')}</p><p class="copyable">${esc(url)}</p>`)
      if(!navigator.clipboard?.writeText)manual()
      else navigator.clipboard.writeText(url).then(()=>toast(t('已复制 X 发帖链接，请在浏览器中打开'))).catch(manual)
      break
    }
    case 'bowls':
    case 'collection': openGallery(); break
    case 'shelf': openGallery(v==='art');break
    case 'swap-vessel':
    case 'pick-bowl': {
      const d=act==='swap-vessel'?root:byName.get(v)
      if(!d)break
      const art=act==='swap-vessel'?v==='art':item.dataset.set==='art'
      const change=art!==(vesselFor(d).kind==='art')
      selectDesign(d.name,art)
      dismiss()
      if(root!==d)choose(d)
      else if(change)render(true)
      if(graph.scene)graph.inspect('vessel')
      else dialog(vesselName(vesselFor(d)),vesselInfo(d,native))
      break
    }
    case 'design': dialog(vesselName(vesselFor(root)),vesselInfo(root,native));break
    case 'copy-vessel':
    case 'copy': {
      const design=vesselFor(root)
      const url=act==='copy-vessel'?design[v==='photo'||v==='extra'?v:'url']:sources[v].url
      if(!url)break
      if (!navigator.clipboard?.writeText) dialog(t('资料网址'),`<p class="copyable">${esc(url)}</p>`)
      else navigator.clipboard.writeText(url).then(()=>toast(t('已复制网址'))).catch(()=>dialog(t('资料网址'),`<p class="copyable">${esc(url)}</p>`))
      break
    }
    case 'help': dialog(t('关于中国粉食图谱'),help()); break
    case 'dismiss': dismiss(); break
    case 'in': graph.zoom(1.2); break
    case 'out': graph.zoom(1/1.2); break
    case 'reset': graph.reset(); break
    case 'view': graph.setMode(v as 'graph'|'inspect'|'flat'); break
    case 'spin': graph.spin(); break
    case 'lift': graph.lift(); break
    case 'pins': graph.togglePins(); break
    case 'see-vessel':
      if(!graph.scene){dialog(vesselName(vesselFor(root)),vesselInfo(root,native));break}
      if(expanded)panelState(true)
      graph.inspect('vessel')
      break
    case 'vessel': graph.inspect('vessel');break
    case 'macro': graph.inspect('food');break
    case 'step': graph.inspect('food',Number(v));break
    case 'overview': graph.overview();break
    case 'expand': panelFilter=undefined; panelState(!panel); break
    case 'random': {
      const matches=pool()
      const options=matches.filter(x=>x!==root)
      if (!matches.length) toast(t('请先选择有结果的范围'))
      else if (!options.length && !listing()) toast(t('当前范围只有这一条记录'))
      else choose(options.length ? options[Math.floor(Math.random()*options.length)] : matches[0])
      break
    }
  }
})
document.addEventListener('keydown', e => {
  if (e.isComposing) return
  if (!$('languages').hidden) {
    if (e.key==='Escape') {
      languageMenu(false)
      document.querySelector<HTMLElement>('[data-act="language"]')!.focus()
      return
    }
    if (['ArrowUp','ArrowDown','Home','End'].includes(e.key)) {
      e.preventDefault()
      const options=Array.from($('languages').querySelectorAll('button'))
      const here=options.indexOf(document.activeElement as HTMLButtonElement)
      const end=options.length-1
      const next=e.key==='Home'?0:e.key==='End'?end:e.key==='ArrowUp'?(here<=0?end:here-1):(here+1)%options.length
      options[next].focus()
      return
    }
  }
  if (e.key==='Escape') {
    if (!$('modal').hidden) dismiss()
    else if (!$('results').hidden) closeSearch()
    else if (popup) closePopup()
    else if (panelFilter || expanded) { panelFilter=undefined; panelState(true) }
    else if (mode!=='graph') choose(root,false)
    else if (graph.inDetail) graph.overview()
    else if (graph.mode==='inspect') graph.setMode('graph')
    else if (!panel) panelState(true)
    return
  }
  if (!$('modal').hidden) {
    if (e.key==='Tab') {
      const controls=Array.from($('modal').querySelectorAll<HTMLElement>('button:not([hidden]),a,input'))
      const last=controls.length-1
      if (e.shiftKey && document.activeElement===controls[0]) { e.preventDefault(); controls[last].focus() }
      else if (!e.shiftKey && document.activeElement===controls[last]) { e.preventDefault(); controls[0].focus() }
    }
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k') {
    e.preventDefault()
    openSearch()
    input.focus()
    input.select()
  } else if (e.target!==input && mode==='graph' && !e.metaKey && !e.ctrlKey) {
    if (e.key==='+' || e.key==='=') graph.zoom(1.2)
    if (e.key==='-') graph.zoom(1/1.2)
    if (e.key==='0') graph.reset()
    if (e.key.toLowerCase()==='l'&&!e.repeat&&!e.altKey&&!e.isComposing&&!e.shiftKey) graph.lift()
    if (e.key==='ArrowLeft') graph.orbit(-76,0)
    if (e.key==='ArrowRight') graph.orbit(76,0)
    if (e.key==='ArrowUp') graph.orbit(0,55)
    if (e.key==='ArrowDown') graph.orbit(0,-55)
  }
})
// ThreeRT can report a resize when the WebView has just measured a label.
// A redundant rebuild here would invalidate IDs of controls still on screen.
const dimensions=()=>[innerWidth,innerHeight,devicePixelRatio].join('/')
let lastSize=dimensions(), resizing=false
window.addEventListener('resize',()=>{
  if (resizing || lastSize===dimensions()) return
  resizing=true
  requestAnimationFrame(()=>{
    resizing=false
    const current=dimensions()
    if (current===lastSize) return
    lastSize=current
    if (isMobile() && !panel) panel=true
    render(true)
  })
})
function openIndexLink(address: string) {
  if (!address) return
  const parts=address.split('/')
  if (parts.length>2 || parts.some(p=>!p)) return
  const [province,city]=parts
  const scope: Filter = address==='全国' ? {} : city ? {province,city} : {province}
  if (!dishes.some(d=>inFilter(d,scope))) return
  indexed=true
  showList('catalog','',scope)
}
if (!native) window.addEventListener('hashchange',()=>{
  const address=resolveAddress(readLink())
  const item=byName.get(address)
  if (!$('modal').hidden) dismiss()
  if (!$('results').hidden) closeSearch()
  if (item) choose(item,true,true)
  else openIndexLink(address)
})
render()
if (!byName.has(initialLink)) openIndexLink(initialLink)
else if (initialLink!==readLink()) setAddress(initialLink)
const startView=opening?.get('view')
const startDish=root
void graph.boot().then(()=>{
  if(!startView||mode!=='graph'||root!==startDish||!$('modal').hidden)return
  if(startView==='bowls')openGallery()
  if(startView==='vessel'&& !graph.scene)dialog(vesselName(vesselFor(root)),vesselInfo(root,native))
  else if(startView==='vessel'||startView==='food')graph.inspect(startView)
})
