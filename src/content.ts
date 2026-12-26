import { formOf } from './food.ts'
import { about, cityLabel, english, languages, locale, place, regionCount, t, term, titleOf, zh, type Locale } from './i18n.ts'
import {
  areaOf, buckets, cityOf, dishes, facets, groups, keys, provinces, sourceHost, sourceKind, sources,
  type Dish, type Facet, type Filter, type Branch,
} from './atlas.ts'
import { vessels, served, servingColumns, servingRows, servingTileIndex, vesselCategories, vesselKeywords, designFor, servingFor, vesselFor, type Vessel } from './vessels.ts'
import { icon, logo } from './icons.ts'
import { dishIntent } from './share.ts'
import { previewIndex, previewColumns, previewRows } from './previews.ts'
import { controls, landmarks, type Layout, type Node } from './layout.ts'

export const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function art(d: Dish) {
  const photo=dishPhoto(d)
  if(photo)return `<span aria-hidden="true" class="bowl shop-thumb"><i class="${photo.className}" style="${photo.style}"></i></span>`
  const a = d.art
  return `<span aria-hidden="true" class="bowl sheet${Math.floor(a/9) + 1}" style="background-position:${(a%3)*50}% ${(Math.floor(a/3)%3)*50}%"></span>`
}
export function tool(action: string, symbol: string, label: string, cls='', value='', size=20) {
  return `<button type="button" class="tool ${cls}" data-act="${action}" data-v="${esc(value)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(symbol,size)}</button>`
}
function favorite(d: Dish, saved: Set<string>) {
  const on = saved.has(d.name), label = on ? t('取消收藏') : t('收藏这碗')
  return `<button type="button" class="tool save ${on?'saved':''}" data-act="save" data-v="${d.name}" title="${label}" aria-label="${label} · ${esc(titleOf(d))}" aria-pressed="${on}">${icon('heart',22,on)}</button>`
}
// Only the hosted site ships the two videos. Keep the single-file download offline.
declare const __ATLAS_FILM__: boolean
function filmLink(compact:boolean){
  if(typeof __ATLAS_FILM__==='undefined' || !__ATLAS_FILM__)return ''
  const title=t('观看演示视频')
  return `<a class="${compact?'tool tour-icon':'tour-link'}" href="./tour/?lang=${locale}" title="${title}" aria-label="${title}">${icon('film',compact?22:19)}${compact?'':title+' · 0:46'}</a>`
}
export const topbar = ()=>`
    <button class="brand" data-act="home" aria-label="${t('回到柳州螺蛳粉')}">${logo}<span>${t('中国粉食图谱')}</span></button>
    <nav aria-label="${t('浏览方式')}">
      <button data-act="graph">${icon('graph',19)}<span>${t('关系图谱')}</span></button>
      <button data-act="country">${icon('compass',19)}<span>${t('地域总览')}</span></button>
      <button data-act="catalog">${icon('book',19)}<span>${t('粉食名录')}</span></button>
    </nav>
    <div class="head-end">
      <div id="search-box">
        <label for="q">${icon('search',19)}</label>
        <input type="search" id="q" aria-label="${t('搜索粉名、地区、食材')}" autocomplete="off" spellcheck="false" placeholder="${t('搜索粉名、地区、食材')}">
        <kbd>⌘ K</kbd>${tool('close-search','close',t('关闭搜索'),'search-close')}
        <div id="results" class="float" hidden></div>
      </div>
      ${tool('search','search',t('搜索'),'mobile-search', '',22)}
      <div id="language">
        <button class="language-trigger" data-act="language" aria-label="${t('选择语言')}" title="${t('选择语言')}" aria-haspopup="true" aria-expanded="false">
          ${icon('globe',18)}<span>${locale==='en'?'EN':locale==='zh-TW'?'繁體':'简体'}</span>${icon('down',12)}
        </button>
        <div class="float" id="languages" role="group" aria-label="${t('语言')}" hidden>
          ${(Object.keys(languages) as Locale[]).map(lang=>`<button data-act="lang" data-v="${lang}" lang="${lang}" aria-pressed="${locale===lang}">${languages[lang]}${locale===lang?icon('check',17):''}</button>`).join('')}
        </div>
      </div>
      ${tool('favorites','heart',t('我的收藏'),'heart','',22)}
      ${filmLink(true)}
      ${tool('help','help',t('图谱说明'),'help','',22)}
    </div>
`
export const legend=()=>`${keys.map(k=>`<span><i style="background:${facets[k].color}"></i>${term(facets[k].title)}</span>`).join('')}`
export const controlsBar=()=>`
    <div id="modes" role="group" aria-label="${t('显示方式')}" hidden>
      <button data-act="view" data-v="graph" title="${t('拖动旋转，按住 Shift 拖动平移')}">${icon('cube',17)}<span>${t('3D 图谱')}</span></button>
      <button data-act="view" data-v="inspect" title="${t('放大看这碗粉和配料')}">${icon('focus',17)}<span>${t('赏碗')}</span></button>
      <button data-act="view" data-v="flat" title="${t('切换到平面图谱')}">${icon('graph',17)}<span>${t('平面')}</span></button>
    </div>
    ${tool('spin','orbit',t('自动环绕'))}
    ${tool('pins','tag',t('配料标注'))}
    <div class="zoom">
      ${tool('out','minus',t('缩小'))}<button data-act="reset" id="percent" aria-label="${t('重置缩放')}">100%</button>${tool('in','plus',t('放大'))}
    </div>
    ${tool('reset','center',t('图谱复位'))}
    ${tool('expand','expand',t('展开图谱'))}
  `
export const shell = ()=>`
  <div id="landscape" aria-hidden="true"></div>
  <header>${topbar()}</header>
  <section id="map" aria-label="${t('关系图谱')}">
    <div id="paper-lines" aria-hidden="true"></div>
    <div id="points"></div>
    <div id="ingredients3d" hidden></div>
    <div id="detail-aim" aria-hidden="true" hidden>
      <svg viewBox="0 0 48 48"><path d="M4 15V8Q4 4 8 4H15 M33 4H40Q44 4 44 8V15 M44 33V40Q44 44 40 44H33 M15 44H8Q4 44 4 40V33"/></svg>
    </div>
    <div id="region-list" hidden></div>
  </section>
  <div id="toolbar"></div>
  <div id="lens" hidden></div>
  <div id="popup" class="float" hidden></div>
  <section id="catalog" aria-label="${t('粉食名录')}" hidden></section>
  <div class="graph-footer">
    <div class="legend-slot"><div id="legend">${legend()}</div></div>
    <div id="tools">${controlsBar()}</div>
  </div>
  <div id="scrim" hidden data-act="collapse"></div>
  <aside id="detail" aria-label="${t('粉食档案')}"></aside>
  <div id="modal" hidden></div>
  <div id="notice" role="status" aria-live="polite"></div>
`
const regionCounts = new Map(buckets(dishes,'province'))
function areaButtons(area: keyof typeof groups) {
  return groups[area].map(p=>`<button class="regional" data-act="province" data-v="${p}">${place(p)}<small>${regionCounts.get(p)}</small></button>`).join('')
}
export function regionList() {
  return `<div class="area-intro"><h1>${t("地域总览")}</h1><p>${regionCount(provinces.length,dishes.length)}</p></div>` +
    landmarks.map(({area,dish})=>`<section>${art(dish)}<div><h2>${term(area)}</h2><div class="area-buttons">${areaButtons(area)}</div></div></section>`).join('')
}
export function nodeMarkup(n: Node) {
  const { kind,id,label,size,font } = n
  const css = `--size:${size}px;--text:${font}px;--offset:${n.offset||0}px;--letters:${label.length};`
  if (kind === 'nation') return `<button id="node-${id}" class="point nation" style="${css}" data-act="all" aria-label="${t('全国粉食名录')}">
    ${icon('bowl',30)}<strong>${t('中国粉食')}</strong><span>${t('{n} 个省级地区',{n:provinces.length})}</span><span>${t('{n} 条记录',{n:dishes.length})} ${icon('right',13)}</span></button>`
  if (kind === 'area') {
    return `<div id="node-${id}" class="point area" style="${css}">${art(n.dish!)}
      <button class="area-hit" aria-label="${titleOf(n.dish!)}" title="${titleOf(n.dish!)}" data-act="country-dish" data-v="${n.dish!.name}"></button>
      <div class="area-label"><h2>${term(label)}</h2><div class="area-buttons">${areaButtons(label as keyof typeof groups)}</div></div></div>`
  }
  if (kind === 'facet') {
    const b = n.branch!, f = facets[b.key]
    return `<button id="node-${id}" data-act="relation" data-v="${b.key}:${esc(label)}" class="point hub${label.length>=4?' long-hub':''}" style="${css}--ink:${f.color};--wash:${f.pale}" aria-label="${term(f.title)} · ${esc(term(label))} · ${t('{n} 条',{n:b.matches.length})}" title="${t('查看{n}条相关记录',{n:b.matches.length})}"><span>${icon(f.icon,20)}<b>${esc(term(label))}</b></span></button>`
  }
  return `<button id="node-${id}" class="point ${kind}" style="${css}" data-act="${kind==='focus'?'detail':'choose'}" data-v="${esc(label)}" aria-label="${esc(titleOf(n.dish!))}" title="${cityLabel(n.dish!)} · ${esc(titleOf(n.dish!))}${english()?' · '+label:''}">
    <span class="plate-outline"></span>${art(n.dish!)}<strong>${esc(titleOf(n.dish!,true))}</strong>
  </button>`
}

export function wires(plan: Layout) {
  const {width,height} = plan
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${plan.links.map(l=>{
    const [a,c,d,b]=controls(l)
    const point = (x: 'x'|'y') => (a[x] + 3*c[x] + 3*d[x] + b[x])/8
    const color = facets[l.key].color
    return `<path d="M${a.x} ${a.y} C${c.x} ${c.y} ${d.x} ${d.y} ${b.x} ${b.y}" fill="none" stroke="${color}" stroke-width="${l.a.kind==='focus'?2:1.45}" opacity=".57"/><circle cx="${point('x')}" cy="${point('y')}" r="2.8" fill="${color}"/>`
  }).join('')}</svg>`
}

export function row(d: Dish, act = 'choose', cls = '') {
  return `<button class="result ${cls}" data-act="${act}" data-v="${d.name}">${art(d)}<span><strong>${esc(titleOf(d))}</strong><small>${cityLabel(d)}　·　${term(d.taste)}</small></span>${icon('right',15)}</button>`
}
function servingTile(v:Vessel,filled:boolean){
  return cropTile(servingTileIndex(v,filled),servingColumns,servingRows)
}
function cropTile(index:number,cols:number,rows:number){
  const x=index%cols/Math.max(1,cols-1),y=Math.floor(index/cols)/Math.max(1,rows-1)
  return `background-size:${cols*100}% ${rows*100}%;background-position:${x*100}% ${y*100}%`
}
function dishPhoto(d:Dish){
  const v=vesselFor(d)
  if(v.dish)return {className:'shop-photo',style:servingTile(v,true)}
  const index=previewIndex(d)
  if(index!==undefined)return {className:'preview-photo',style:cropTile(index,previewColumns,previewRows)}
}
function swatch(v:Vessel,portrait=false,filled=false){
  if(v.kind!=='art')return `<i class="design shop-photo" style="${servingTile(v,filled)}" aria-hidden="true"></i>`
  const x=(v.index%6)/5*100,y=Math.floor(v.index/6)/7*100
  return `<i class="design${portrait?' portrait':''}" style="background-position:${x}% ${y}%" aria-hidden="true"></i>`
}
export const vesselName=(v:Vessel)=>english()?v.english:zh(v.name)
const vesselNote=(v:Vessel)=>english()?v.about:zh(v.note)
const category=(v:Vessel)=>t(vesselCategories[v.kind])
const samples=new Map<Vessel,Dish>()
for(const d of dishes){
  const style=designFor(d)
  if(!samples.has(style))samples.set(style,d)
  const bowl=servingFor(d)
  if(bowl.dish)samples.set(bowl,d)
}
export function gallery(d:Dish,art=vesselFor(d).kind==='art'){
  const current=vesselFor(d)
  const list=art?vessels:served
  const searchLabel=t('搜索地区、粉名或碗名')
  const groups=[true,false].map(gx=>{
    const rows=list.filter(v=>(samples.get(v)!.province==='广西')===gx)
    return `<section class="gallery-group">
      <h3>${t(gx?'广西各市':'其他地区')}<small>${t(art?'{n} 款':'{n} 例',{n:rows.length})}</small></h3>
      <div>${rows.map(v=>{
        const chosen=v===current||art&&v===designFor(d)?d:samples.get(v)!
        const region=gx?chosen.place.split('·')[0]:chosen.province
        return `<button data-act="pick-bowl" data-v="${esc(chosen.name)}" data-set="${art?'art':'shop'}" data-bowl="${esc(vesselKeywords(v))}" aria-current="${v===current?'true':'false'}">
          ${!art?`<em>${esc(place(region))} · ${category(v)}</em>`:''}
          ${swatch(v,true,!art)}<strong>${esc(art?vesselName(v):titleOf(chosen,true))}</strong><small>${art?esc(place(region))+' · '+esc(titleOf(chosen,true)):esc(vesselName(v))}</small>
        </button>`
      }).join('')}</div>
    </section>`
  }).join('')
  return `<div class="gallery-bar"><div class="gallery-tabs">
    <button data-act="shelf" data-v="shop" aria-pressed="${!art}">${t('粉店用碗')} <b>${served.length}</b></button>
    <button data-act="shelf" data-v="art" aria-pressed="${art}">${t('风物创作')} <b>${vessels.length}</b></button>
  </div><label class="gallery-search">${icon('search',17)}<input type="search" id="bowl-query" autocomplete="off" spellcheck="false" aria-label="${searchLabel}" placeholder="${searchLabel}"></label></div>
    <p class="gallery-lead">${t(art?'图谱原创的器形与纹样，取材于各地风物。':'根据报道和实拍选取粉店用碗。点一碗看对应的粉和资料。')}</p><div class="gallery">${groups}<p id="no-bowls" role="status" hidden>${t('没有找到相应的碗，请换个词试试。')}</p></div>`
}
export function vesselInfo(d:Dish,native:boolean) {
  const v=vesselFor(d)
  const art=v.kind==='art'
  const other=art?servingFor(d):designFor(d)
  const links=(['url','photo','extra'] as const).map(key=>{
    const address=v[key]
    if(!address)return ''
    const open=native?`<button data-act="copy-vessel" data-v="${key}">`:`<a href="${esc(address)}" target="_blank" rel="noopener noreferrer">`
    const label=key==='extra'?'相关报道':key==='photo'?'图文参考':art?'灵感出处':'用碗资料'
    return `${open}${icon('sources',16)}${t(label)} · ${esc(address.split('/')[2])}${icon(native?'book':'ext',16)}</${native?'button':'a'}>`
  }).join('')
  return `<div class="vessel-info">
    <small>${esc(cityLabel(d))} · ${esc(titleOf(d))} · ${category(v)}</small>${swatch(v)}
    <p>${esc(vesselNote(v))}</p>
    ${v.kind==='generic'?'':`<p class="footnote">${t(art?'这是为图谱绘制的地方风物创作，纹样不代表当地粉店的用碗习惯。':'复原器形和配色时参照了报道或照片，各家店用碗有别。')}</p>`}
    <div class="bowl-refs">${links}</div>
    <button class="swap-vessel" data-act="swap-vessel" data-v="${art?'shop':'art'}">${swatch(other,true)}<span>${t(!art?'切换到风物创作':other.kind==='generic'?'换回器形示意':'换回日常用碗')}<strong>${esc(vesselName(other))}</strong></span>${icon('right',14)}</button>
    <button class="gallery-link" data-act="collection">${icon('tiles',17)}${t('打开碗谱')}${icon('right',14)}</button>
  </div>`
}
export function magnifier(d:Dish) {
  const v=vesselFor(d)
  const form=formOf(d),lift=form==='strands'||form==='ribbons'
  return `<div class="lens-controls">
    ${lift?`<button data-act="lift" aria-keyshortcuts="L" title="${t('挑起粉条，也可以直接上下拖动筷子（L）')}">${icon('lift',18)}<span>${t('挑粉')}</span></button>`:''}
    <button data-act="overview" aria-label="${t('整碗')}" title="${t('整碗')}">${icon('back',16)}<span>${t('整碗')}</span></button>
    <button data-act="macro">${icon('search',16)}<span>${t('细看粉身')}</span></button>
    <div class="steps">
      <button data-act="step" data-v="-1" aria-label="${t('上一处')}" title="${t('上一处')}">${icon('right',18)}</button>
      <span role="status" aria-live="polite"><strong id="stop-title"></strong><small id="stop-count"></small></span>
      <button data-act="step" data-v="1" aria-label="${t('下一处')}" title="${t('下一处')}">${icon('right',18)}</button>
    </div>
    <button data-act="vessel" title="${t('看碗身和用碗资料')}" aria-label="${t('看碗')}">${icon('bowl',17)}<span>${t('看碗')}</span></button>
    <button data-act="design" title="${t('用碗说明')} · ${esc(vesselName(v))}">${swatch(v)}<strong>${esc(vesselName(v))}</strong>${icon('info',16)}</button>
    <button data-act="bowls" title="${t('各地碗款')}" aria-label="${t('各地碗款')}">${icon('tiles',15)}<span>${t('碗谱')}</span></button>
  </div>`
}

export function detail(d: Dish, saved: Set<string>, related: Dish[], native=false, view='graph') {
  const featured = ['桂林米粉','南宁老友粉','蒙自过桥米线','重庆酸辣粉'].indexOf(d.name)
  const vessel=vesselFor(d)
  const share=icon('share',15)+t('分享到 X')
  const shareButton=native?`<button class="share-x" data-act="share-x">${share}</button>`:
    `<a class="share-x" href="${esc(dishIntent(d,view))}" rel="noopener noreferrer" target="_blank">${share}</a>`
  const cover = d.name === '柳州螺蛳粉' || featured >= 0
  const photo=dishPhoto(d)
  const image=photo?`<div class="cover special served-photo ${photo.className}" style="${photo.style}" role="img" aria-label="${t('盛粉示意')} · ${esc(titleOf(d))} · ${esc(vesselName(vessel))}"></div>`:
    `<div class="cover ${cover?(featured<0?'special':'special plate-set p'+featured):''}" role="img" aria-label="${t('示意插画')} · ${cover?titleOf(d):t('同类粉食')}">${cover?'':art(d)}</div>`
  const badge = (k: 'base'|'method'|'taste') => `<button data-act="relation" data-v="${k}:${d[k]}" title="${t('查看同{x}粉食',{x:term(facets[k].title)})}" style="--ink:${facets[k].color}">${icon(facets[k].icon,17)}${term(d[k])}</button>`
  return `<div class="record">
    <div class="record-head">
      <button data-act="relation" title="${esc(cityLabel(d))}" data-v="province:${d.province}">${icon('pin',17)}<span>${cityLabel(d)}</span></button><button class="family" data-act="relation" data-v="family:${esc(d.family)}">${esc(term(d.family))}</button>${tool('close-panel','close',t('收起档案'))}
    </div>
    <div class="cover-frame">${image}
      <button class="vessel-link" data-act="see-vessel" title="${t('看碗身和用碗资料')}">${swatch(vessel,true)}<span>${esc(vesselName(vessel))}</span>${icon('right',13)}</button>
      <button class="design-card" data-act="design">${swatch(vessel)}<small class="bowl-kind">${category(vessel)}</small><strong>${esc(vesselName(vessel))}${icon('info',15)}</strong><span>${esc(vesselNote(vessel))}</span></button>
    </div>
    <div class="title-row"><h1 class="${d.name.length>6?'long':''}">${esc(titleOf(d))}</h1>${favorite(d,saved)}</div>
    ${english()?`<p lang="zh-CN" class="original-name">${esc(d.name)}</p>`:''}
    <div class="metadata">${badge('base')}<i></i>${badge('method')}<i></i>${badge('taste')}</div>
    <p class="description">${esc(about(d))}</p>
    <div class="ingredients"><div class="ingredient-title"><h3>${t(d.method==='制粉'?'制粉原料':'常见配料')}</h3>${shareButton}</div>
      <div class="chips">${d.ingredients.map(a=>`<button data-act="relation" data-v="ingredient:${esc(a)}">${esc(term(a))}</button>`).join('')}</div>
    </div>
    <div class="record-actions">
      <button data-act="sources" class="source-btn">${icon('sources',17)}${t('资料出处')}<span>${d.sources.length}</span></button>
      <button data-act="compare" class="compare-btn">${icon('compare',17)}${t('对比两碗')}</button>
    </div>
    ${related.length ? `<div class="related"><h3>${t('再尝一碗')}</h3><div>${related.map(other=>`<button data-act="choose" data-v="${other.name}">${art(other)}<span>${esc(titleOf(other,true))}</span></button>`).join('')}</div></div>` : ''}
    ${d.aliases.length ? `<p class="aka">${t('也可搜索')}　${d.aliases.map(a=>esc(zh(a))).join(english()?', ':'、')}</p>`:''}
  </div>`
}

export function mini(d: Dish) {
  return `<button class="mini" data-act="detail">${art(d)}<span><strong>${esc(titleOf(d))}</strong><small>${cityLabel(d)}　·　${term(d.taste)}</small></span><span class="read">${t('看详情')} ${icon('right',15)}</span></button>`
}

export function relation(b: Branch, root: Dish, global: boolean, count: number) {
  const f = facets[b.key], size = b.matches.length
  return `<div class="relations">
    <div class="record-head"><button data-act="detail">${icon('back',18)}${esc(titleOf(root))}</button>${tool('close-panel','close',t('收起档案'))}</div>
    <h2 style="color:${f.color}">${icon(f.icon,24)}${esc(term(b.value))}<small>${term(f.title)} · ${t('{n} 条',{n:size})}</small></h2>
    <button data-act="catalog-relation" class="see-all" data-v="${b.key}:${esc(b.value)}">${t('在名录中查看全部 {n} 条',{n:count})} ${icon('go',16)}</button>
    ${!global?'<small class="muted">'+t('下方仅列出当前筛选范围内的粉食')+'</small>':''}
    <div class="matches">${b.matches.map(x=>row(x,'choose',x===root?'current':'')).join('')}</div>
  </div>`
}

export function sourceList(d: Dish, native: boolean) {
  return `<div class="source-list">
    <p>${esc(titleOf(d))}　·　${t('{n} 份资料',{n:d.sources.length})}</p>
    ${d.sources.map(id => {
      const s = sources[id], host = sourceHost(s), kind = sourceKind(s)
      const tag = native ? 'button' : 'a'
      return `<${tag} ${native?`data-act="copy" data-v="${id}"`:`href="${esc(s.url)}" rel="noopener noreferrer" target="_blank"`}><div>
        <small>${esc(term(kind))}${kind!==host?'　·　'+esc(host):''}</small><strong>${esc(s.title)}</strong>
        ${native?'<small>'+t('复制网址')+'</small>':''}</div>${icon(native?'book':'ext',18)}</${tag}>`
    }).join('')}
    <p class="footnote">${t(native?'点击条目复制网址，在浏览器中阅读原文。':'点击条目在新窗口阅读原文。')} ${t('资料用于记录当地做法，食材搭配会因店家和家庭而异。')}${english()?' '+t('资料标题保留原文'):''}</p>
  </div>`
}

export function help() {
  return `<div class="intro">
    ${filmLink(false)}
    <h3>${t('从一碗粉，逛到另一座城')}</h3>
    <p>${t('点任意一碗，将它移到图谱中心。点带颜色的关系标签，查看同地域、原料、风味、做法或配料的粉食。图上只画部分例子，列表里可以看全。')}</p>
    <p>${t('在 3D 图谱中拖动可环绕和俯仰，按住 Shift 拖动可平移。用滚轮或双指缩放，方向键旋转，按 0 或点准星复位。平面图可以直接拖动平移。')}</p>
    <p>${t('点“赏碗”看近景，点标注找同类粉食。侧视或大幅放大时标注自动收起。环绕按钮控制自动旋转，拖动即可暂停。')}</p>
    <p>${t('在“赏碗”里，点筷子或按 L 挑粉，也可以直接上下拖筷子。点配料看特写，轻点汤面看涟漪。开启减少动态效果后，再点一次就能放下。')}</p>
    <p>${t('选“细看粉身”逐样查看粉和配料。选“看碗”看外壁，拖动可绕碗转一圈。点碗名查看用碗资料或切换风物创作，点“整碗”或按 Esc 返回。')} ${t('在“看碗”中打开“碗谱”，选一只碗就能跳到对应的粉食。')}</p>
    <p>${t('在档案中点“对比两碗”，可以查另一种粉，逐项比较做法和配料。有些对照还附上两者的联系，如一种地方米粉如何在异地入菜。')}</p>
    <p>${t('在“粉食名录”中切换到“地域索引”，可以一次列出所有匹配的粉名。点地名缩小范围，点粉名回到图谱。右上角的心形图标能查看本机收藏。')}</p>
    <p>${t('按 ⌘ K 或 Ctrl K 搜索。可输入简繁中文、拼音或英文，也可以组合地名和配料，比如“广西 柳州 酸笋”。搜“桂林老四样”可以找齐四种传统米粉。')}</p>
    <h3>${t('收录范围')}</h3>
    <p>${t('目前收录 {p} 个省级地区的 {d} 条记录。其中广西 {g} 条，覆盖 14 个地级市。在地域总览点省名，可进一步按城市或地方筛选。各区为浏览分组，节点位置仅表示关系。',{p:provinces.length,d:dishes.length,g:dishes.filter(d=>d.province==='广西').length})}</p>
    <p>${t('从米粉、米线、河粉、粿条延伸到粉丝、粉条、凉粉、粉皮和部分同工艺小吃，也收录有明确产地的粉制品。普通面条和烹饪用粉末不在此列。粉类按主要形态与地方叫法归组，用于浏览。')}</p>
    <p>${t('地方归属指有资料记录的流行地点，口味和做法各取一种代表。同名异做会分列，别名合并检索。各地乡镇和店家做法众多，名录仍有遗漏。')}</p>
    <p>${t('资料来自非遗项目、地方文旅、报刊和个别商家。3D 模型按形态和配料组合，AI 插画按同类粉食共用，均为示意，具体做法请看文字及出处。')}</p>
    <small>ThreeRT · Three.js　/　${t('马善政毛笔楷书')}</small>
  </div>`
}

export type Popup = 'province' | 'base' | 'more' | 'city'
export function toolbar(f: Filter, open: Popup | '', catalog: boolean, previous: boolean) {
  const trigger = (key: Popup, label: string, symbol: string, selected: boolean) => `<button class="filter-btn ${selected?'chosen':''}" data-act="popup" data-v="${key}" title="${esc(label)}" aria-expanded="${open===key}">${icon(symbol,17)}<span>${esc(label)}</span>${icon('down',13)}</button>`
  const condensed = [f.family, f.method, f.taste, f.ingredient].filter(Boolean)
  const extra = condensed.length > 1 ? t('筛选') + ' · ' + condensed.length : condensed[0] ? term(condensed[0]) : t('更多筛选')
  return `<div class="filters">
    ${!catalog && previous ? tool('prev','back',t('回到上一碗'),'back-btn'):''}
    ${trigger('province', f.city || f.province ? place(f.city || f.province!) : t('全国地区'), 'pin', !!f.province)}
    ${trigger('base', f.base ? term(f.base) : t('全部原料'), 'rice', !!f.base)}
    ${trigger('more',extra, 'filter', !!condensed.length)}
    ${Object.values(f).some(Boolean)?`<button class="clear" data-act="clear" aria-label="${t('清空筛选')}" title="${t('清空筛选')}">${icon('close',16)}<span>${t('清空')}</span></button>`:''}
  </div><button class="shuffle" data-act="random" title="${t('从当前结果中随机选一碗')}">${icon('shuffle',17)}<span>${t('随机一碗')}</span></button>`
}
export function cityStrip(f: Filter, data: Dish[]) {
  if (!f.province) return ''
  const entries = buckets(data.filter(d=>d.province===f.province),'city')
  if (entries.length < 2) return ''
  return `<div class="places"><span>${place(f.province)}</span><div class="choices">
    ${option(f,'city','',entries.reduce((sum,e)=>sum+e[1],0),t('全部'))}
    ${entries.map(([k,count])=>option(f,'city',k,count)).join('')}
  </div></div>`
}
function option(f:Filter, key:keyof Filter, value:string, count:number, label=key==='province'||key==='city'?place(value):term(value)) {
  return `<button data-act="set" data-v="${key}:${esc(value)}" class="${(f[key]||'')===value?'active':''}" ${count===0 && value?'disabled':''}>${esc(label)}<small>${count}</small></button>`
}
export function popover(kind: Popup, f: Filter, available: (skip: keyof Filter) => Dish[]) {
  function section(key: Facet) {
    const rows = available(key)
    const counts = buckets(rows,key)
    const attr = facets[key]
    const choices = key==='ingredient' ? counts.slice(0,20) : counts
    if (key === 'ingredient' && f.ingredient && !choices.some(e=>e[0]===f.ingredient)) choices.push([f.ingredient, counts.find(e=>e[0]===f.ingredient)?.[1]??0])
    return `<section><h4>${icon(attr.icon,17)}${key==='ingredient'?t('常用配料'):term(attr.title)}</h4><div class="choices">${option(f,key,'',rows.length,t('不限'))}${choices.map(([v,n])=>option(f,key,v,n)).join('')}</div></section>`
  }
  if (kind === 'province' || kind === 'city') {
    const rows = available('province')
    const map = new Map(buckets(rows, 'province'))
    return `<div class="region-title"><h4>${t('地区')}</h4>${option(f,'province','',rows.length,t('全国'))}</div>
      ${cityStrip(f,rows)}
      ${Object.entries(groups).map(([area,ps])=>`<div class="place-row"><span>${term(area)}</span><div class="choices">${ps.map(p=>option(f,'province',p,map.get(p)??0)).join('')}</div></div>`).join('')}`
  }
  return kind === 'base' ? section('base') : section('family')+section('method')+section('taste')+section('ingredient')
}

// Keep every currently matching title visible and searchable on one page.
function placeIndex(pool: Dish[]) {
  const sorted = new Map<string,Map<string,Dish[]>>()
  for (const d of pool) {
    let towns = sorted.get(d.province)
    if (!towns) sorted.set(d.province,towns=new Map())
    const city = cityOf(d)
    if (!towns.has(city)) towns.set(city,[])
    towns.get(city)!.push(d)
  }
  const sections = provinces.flatMap(p => {
    const places = sorted.get(p)
    if (!places) return []
    const items = [...places.values()].flat()
    const lines = [...places].map(([city, ds])=>
      `<div class="index-line"><button class="index-city" data-act="at-city" data-v="${p}:${esc(city)}">
        ${esc(place(city))}<small>${ds.length}</small></button>
        <div>${ds.map(d=>`<button data-act="choose" data-v="${esc(d.name)}" title="${esc(cityLabel(d))} · ${term(d.family)} · ${term(d.taste)}">${esc(titleOf(d))}</button>`).join('')}</div></div>`
    ).join('')
    return [`<section data-province="${p}"><h2>
      <button data-act="set" data-v="province:${p}">${art(items[0])}${place(p)}</button>
      <small>${term(areaOf(p))}　·　${t('{n} 条',{n:items.length})}</small></h2>${lines}</section>`]
  })
  return `<div class="place-index">${sections.join('')}</div><div class="end">${t('已显示全部匹配记录')}</div>`
}

export function catalogue(pool: Dish[], f: Filter, saved: Set<string>, query: string, limit: number, favorites: boolean, cities: Dish[], indexed: boolean) {
  const title = favorites ? t('我的收藏') : f.province ? t('{x}粉食',{x:place(f.province)}) : t('全国粉食')
  const regions = new Set(pool.map(d => d.province)).size
  return `<div class="catalog-inner">
    <div class="catalog-heading"><h1>${title}</h1><span>${regionCount(regions,pool.length)}</span>
      ${query?`<button class="query-chip" data-act="clear-search">${esc(query)} ${icon('close',15)}</button>`:''}
      <div class="view-switch" role="group" aria-label="${t('名录样式')}">
        <button data-act="cards" aria-pressed="${!indexed}">${icon('tiles',16)}${t('图文卡片')}</button>
        <button data-act="index" aria-pressed="${indexed}">${icon('list',16)}${t('地域索引')}</button>
      </div></div>
    ${f.province?cityStrip(f,cities):`<div class="province-strip">${[...new Map(buckets(cities,'province'))].map(([p,n])=>option(f,'province',p,n)).join('')}</div>`}
    ${pool.length ? indexed ? placeIndex(pool) : `<div class="cards">${pool.slice(0,limit).map(d=>`<article class="card">
      <button data-act="choose" data-v="${d.name}" aria-label="${esc(titleOf(d))}">${art(d)}<span class="card-text"><small>${cityLabel(d)}</small><strong>${esc(titleOf(d))}</strong>
      <span>${term(d.base)} · ${term(d.method)} · ${term(d.taste)}</span></span></button>${favorite(d,saved)}</article>`).join('')}</div>
      ${limit < pool.length ? `<button class="load-more" data-act="more-cards">${t('继续浏览')}　${limit} / ${pool.length} ${icon('down',15)}</button>` : `<div class="end">${t('已显示全部匹配记录')}</div>`}` :
      `<div class="empty">${icon(favorites?'heart':'search',31)}<h3>${t(favorites && !saved.size?'还没有收藏的粉食':'没有匹配的记录')}</h3>
      <button data-act="${favorites?'catalog':'clear'}">${t(favorites?'逛逛粉食名录':'清空筛选')}</button></div>`}
  </div>`
}
