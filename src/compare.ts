import { about, cityLabel, english, listOf, paired, place, t, term, titleOf } from './i18n.ts'
import { counterparts, dishes, search, type Dish } from './atlas.ts'
import { art, esc, row } from './content.ts'
import { icon } from './icons.ts'

export function recommendations(d: Dish, nearby: Dish[]) {
  const named = counterparts(d).map(pair=>pair.dish)
  // Keep the editor's examples first. For records without a specific pairing,
  // add nearby graph nodes and dishes of the same regional or culinary family.
  return [...new Set([...named, ...nearby, ...dishes.filter(x=>x.family===d.family), ...dishes])]
    .filter(x=>x!==d).slice(0,8)
}

function summary(first: Dish, second: Dish) {
  const known = counterparts(first).find(item=>item.dish===second)?.connection
  if (known) return paired(known)
  const shared = [
    first.province===second.province ? t('都在{x}有记录',{x:place(first.province)}) : '',
    first.base===second.base ? t('原料同为{x}',{x:term(first.base)}) : '',
    first.family===second.family ? t('同属{x}',{x:term(first.family)}) : '',
    first.method===second.method ? t('做法同为{x}',{x:term(first.method)}) : '',
    first.taste===second.taste ? t('风味同属{x}',{x:term(first.taste)}) : '',
  ].filter(Boolean)
  const same = first.ingredients.filter(i=>second.ingredients.includes(i) && i!=='水')
  if (same.length) shared.push(t('都用到{x}',{x:listOf(same)}))
  return shared.length ? (english()?shared.join('. ')+'.':shared.join('，')+'。') : t('两条记录的地点、原料和做法各有特色，可以从下面的配料与制作细节读起。')
}

export function comparison(a: Dish, b: Dish, choices: Dish[]) {
  const heading = (d: Dish) => `<div class="pair-head">${art(d)}<strong>${esc(titleOf(d))}</strong></div>`
  const line = (label: string, field: (d: Dish) => string) => {
    const x=field(a), y=field(b)
    return `<div class="pair-line${x===y?' alike':''}"><span>${esc(x)}</span><small>${label}</small><span>${esc(y)}</span></div>`
  }
  return `<div class="compare">
    <div class="swap-field">
      <label for="other-q">${icon('search',18)}</label>
      <input id="other-q" type="search" placeholder="${t('搜索另一碗，可输入粉名、地区或食材')}" aria-label="${t('搜索另一碗')}" autocomplete="off">
    </div>
    <div id="alternatives" class="float" hidden></div>
    <div class="quick-pair">${choices.filter(d=>d!==b).slice(0,3).map(d=>`<button data-act="pair" data-v="${d.name}">${esc(titleOf(d,true))}</button>`).join('')}</div>
    <div class="pair-line pair-photos">${heading(a)}<i>${icon('compare',21)}</i>${heading(b)}</div>
    <div class="pair-note">${esc(summary(a,b))}</div>
    ${line(term('地域'),cityLabel)}
    ${line(term('粉类'),d=>term(d.family))}
    ${line(term('原料'),d=>term(d.base))}
    ${line(term('做法'),d=>term(d.method))}
    ${line(term('风味'),d=>term(d.taste))}
    ${line(term('配料'),d=>listOf(d.ingredients))}
    ${line(t('细节'),about)}
    <button class="to-dish" data-act="pair-open" data-v="${b.name}">${t('查看{x}的图谱',{x:esc(titleOf(b))})} ${icon('go',17)}</button>
  </div>`
}

export function compareResults(q: string, a: Dish, choices: Dish[]) {
  const list = q.trim() ? search(q).filter(d=>d!==a).slice(0,7) : choices
  return list.map(d=>row(d,'pair')).join('') || `<p class="empty-search">${t('没有其他匹配记录，试试不同的粉名。')}</p>`
}
