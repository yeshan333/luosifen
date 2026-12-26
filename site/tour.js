// Each chapter starts on the first frame of the corresponding live interaction.
const chapters=[
  [0,'graph','柳州螺蛳粉','旋转粉食图谱','旋轉粉食圖譜','Orbit the atlas'],
  [114,'food','柳州螺蛳粉','圆粉、酸笋与腐竹','圓粉、酸筍與腐竹','Noodles and bamboo shoots'],
  [341,'vessel','柳州螺蛳粉','柳州的宽底铁盆','柳州的寬底鐵盆','Liuzhou’s steel basin'],
  [531,'bowls','柳州螺蛳粉','在碗谱里找柳州','在碗譜裡找柳州','Find Liuzhou in the gallery'],
  [643,'vessel','长安滤粉','融安滤粉配清汤','融安濾粉配清湯','Rong’an and the side soup'],
  [735,'food','融水刮盆粉','融水刮盆粉的米皮','融水刮盆粉的米皮','Rice sheets in Rongshui'],
  [813,'vessel','南宁老友粉','南宁老友粉的红绿碗沿','南寧老友粉的紅綠碗沿','Nanning’s red and green rim'],
  [1084,'vessel','桂林米粉','桂林钢碗与三语切换','桂林鋼碗與三語切換','Guilin and the three languages']
]
const copy={
  'zh-CN':['中国粉食图谱','进入图谱','一碗粉的广西之旅','沿着一根米粉，从柳州的铁盆看到桂林的钢碗。','原创配乐《柳江早市》','章节','在图谱里看这一碗','视频录自三维图谱，只有配乐，没有旁白。','语言','打开碗谱'],
  'zh-TW':['中國粉食圖譜','進入圖譜','一碗粉的廣西之旅','沿著一根米粉，從柳州的鐵盆看到桂林的鋼碗。','原創配樂《柳江早市》','章節','在圖譜裡看這一碗','影片錄自三維圖譜，只有配樂，沒有旁白。','語言','開啟碗譜'],
  en:['Fen Atlas','Open atlas','A taste of Guangxi','Follow the rice noodles from a wide steel basin in Liuzhou to a rolled-rim bowl in Guilin.','Music · Morning on the Liu River','Chapters','Explore this bowl','Recorded in the 3D atlas. Original instrumental score, no narration.','Language','Open the gallery']
}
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
}
function localize(){
  const words=copy[lang]
  document.documentElement.lang=lang
  document.title=words[2]+' · '+words[0]
  const ids=['brand','explore','title','deck','music','chapters','visit-label','note']
  ids.forEach((id,i)=>$(id).textContent=words[i])
  $('language').value=lang
  $('language').setAttribute('aria-label',words[8])
  video.setAttribute('aria-label',words[2])
  for(const a of document.querySelectorAll('.home'))a.href='../?lang='+lang
  const offset=3+Object.keys(copy).indexOf(lang)
  $('list').replaceChildren(...chapters.map(row=>{
    const li=document.createElement('li')
    const button=document.createElement('button')
    const time=document.createElement('time')
    const secs=row[0]/30
    time.dateTime='PT'+secs.toFixed(3)+'S'
    time.textContent='00:'+String(Math.round(secs)).padStart(2,'0')
    button.append(time,row[offset])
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
localize()
