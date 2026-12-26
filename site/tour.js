import { chapters, copy, chapterName } from './chapters.js'
import { publicOrigin, tourPath, xIntent } from '../src/intent.ts'

const $=id=>document.getElementById(id)
const video=document.querySelector('video')
const url=new URL(location.href)
let lang=url.searchParams.get('lang')
if(!lang)try{lang=localStorage.getItem('fen-atlas.lang.1')}catch{}
if(!Object.hasOwn(copy,lang))lang='zh-CN'
let selected=-1
function highlight(){
  // The tolerance is half a frame so seeking to a chapter is stable on WebM.
  const index=Math.max(0,chapters.findLastIndex(([frame])=>frame<=video.currentTime*30+.5))
  if(index===selected)return
  selected=index
  const [,view,dish]=chapters[index]
  for(const [i,button] of document.querySelectorAll('li button').entries()){
    if(index===i)button.setAttribute('aria-current','step')
    else button.removeAttribute('aria-current')
  }
  $('visit-label').textContent=copy[lang][view==='bowls'?9:6]
  $('visit').href='../?lang='+lang+'&view='+view+'#'+encodeURIComponent(dish)
  const post=copy[lang][2]+' · '+chapterName(lang,index)+'\n#'+copy[lang][0].replaceAll(' ','')
  $('share-x').href=xIntent(post,publicOrigin+tourPath(lang,index+1))
}
function localize(){
  const words=copy[lang]
  document.documentElement.lang=lang
  document.title=words[2]+' · '+words[0]
  const ids=['brand','explore','title','deck','music','chapters','visit-label','note']
  ids.forEach((id,i)=>$(id).textContent=words[i])
  $('language').value=lang
  $('language').setAttribute('aria-label',words[8])
  $('share-x').querySelector('span').textContent=words[10]
  video.setAttribute('aria-label',words[2])
  for(const a of document.querySelectorAll('.home'))a.href='../?lang='+lang
  $('list').replaceChildren(...chapters.map((row,index)=>{
    const li=document.createElement('li')
    const button=document.createElement('button')
    const time=document.createElement('time')
    const secs=row[0]/30
    time.dateTime='PT'+secs.toFixed(3)+'S'
    time.textContent='00:'+String(Math.round(secs)).padStart(2,'0')
    button.append(time,chapterName(lang,index))
    button.onclick=()=>{
      video.currentTime=secs
      highlight()
      video.play().catch(()=>video.focus())
    }
    li.append(button)
    return li
  }))
  selected=-1
  highlight()
}
$('language').onchange=event=>{
  lang=event.target.value
  url.searchParams.set('lang',lang)
  history.replaceState(null,'',url)
  try{localStorage.setItem('fen-atlas.lang.1',lang)}catch{}
  localize()
}
for(const evt of ['timeupdate','seeked','loadedmetadata'])video.addEventListener(evt,highlight)
// Restore a shared chapter once, without autoplay or seeking again on a format change.
const chapter=Number(url.searchParams.get('chapter'))
if(Number.isInteger(chapter) && chapter>1 && chapter<=chapters.length){
  const seek=()=>{video.currentTime=chapters[chapter-1][0]/30;highlight()}
  if(video.readyState>=1)seek()
  else video.addEventListener('loadedmetadata',seek,{once:true})
}
localize()
