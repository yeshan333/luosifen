// Build the locale lookup used by the offline WebView and browser. The
// canonical IDs in data/dishes.json are intentionally independent of locale.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pinyin } from 'pinyin-pro'
import * as OpenCC from 'opencc-js'
import assert from 'node:assert/strict'

const read=file=>JSON.parse(readFileSync('data/'+file+'.json','utf8'))
const terms=read('i18n/terms')
const dishes=read('dishes')
const pairs=read('connections')
const toTw=OpenCC.Converter({from:'cn',to:'tw'})
const traditional=s=>toTw(s)
  .replaceAll('複製下方鏈接，在瀏覽器中打開即可編輯 X 帖子。','複製下方連結，在瀏覽器中開啟即可編輯 X 貼文。')
  .replaceAll('已複製 X 發帖鏈接，請在瀏覽器中打開','已複製 X 發文連結，請在瀏覽器中開啟')
  .replaceAll('觀看演示視頻','觀看示範影片')
  .replaceAll(/粉[幹干]/g,'粉乾').replaceAll('蠣幹','蠣乾').replaceAll('幹拌','乾拌')
  // 米干 is the name used in Longgang and Pu'er. Keep 乾江 as a place name.
  .replaceAll(/米[幹乾]/g,'米干').replaceAll('干江','乾江').replaceAll('沙穀米','沙谷米')
  .replaceAll('豬髒','豬臟').replaceAll('內髒','內臟')
  .replaceAll('幹撈','乾撈').replaceAll('幹炒','乾炒').replaceAll('幹米粉','乾米粉')
  .replaceAll('幹粉','乾粉').replaceAll('幹豆','乾豆').replaceAll('幹絲','乾絲')
  .replaceAll('裡松','里松').replaceAll('凱裡','凱里')
  .replaceAll('蘭谿','蘭溪').replaceAll('澂江','澄江').replaceAll('箇舊','個舊')
  .replaceAll(/幹(?=香|切|海味|蘿蔔|條|菌)/g,'乾').replaceAll('收幹','收乾').replaceAll('餘幹','餘干')
  .replaceAll('碗麵','碗面').replaceAll('到湯麵','到湯面').replaceAll('湯麵浮','湯面浮')
  .replaceAll('衝','沖').replaceAll('騰沖','騰衝')
  .replaceAll('制','製').replaceAll('控製','控制').replaceAll('限製','限制')
  .replaceAll('卷邊','捲邊').replaceAll('蕃薯','番薯').replaceAll('姜蔥','薑蔥')
const transcription={
  都安:'du an',都匀:'du yun',黄陂:'huang pi',榃僧:'tan seng',
  乾江:'qian jiang',糯垌:'nuo dong',车陂:'che bei',南口车陂:'nan kou che bei',
  川中呙:'chuan zhong guo',呙凉粉:'guo liang fen',垌心乡:'dong xin xiang',天峨:'tian e',
  彭水晶丝苕粉:'peng shui jing si shao fen',晶丝苕粉:'jing si shao fen',
  覃塘:'tan tang',吴圩:'wu xu',大埔:'da bu',陶圩:'tao xu', 厚街:'hou jie', 虾子:'xia zi',
  筠连:'jun lian', 荥经:'ying jing', 铅山:'yan shan',乐清:'yue qing', 乐平:'le ping',
  枞阳:'zong yang', 六安:'lu an', 蔚县:'yu xian', 井陉:'jing xing', 台州:'tai zhou',长安:'chang an',
  鄠邑:'hu yi',丽水:'li shui',丽江:'li jiang',亳州:'bo zhou',儋州:'dan zhou',敦煌:'dun huang',
  安溪:'an xi', 乐东:'le dong',平乐:'ping le', 西安:'xi an',长岭:'chang ling', 延边:'yan bian',
  螺蛳粉:'luo si fen',粿条:'guo tiao',老友粉:'lao you fen', 干拌:'gan ban', 粉干:'fen gan'
}
const placeNames={
  吕梁:'Lüliang',齐齐哈尔:'Qiqihar',
  香港:'Hong Kong',澳门:'Macao',陕西:'Shaanxi',西藏:'Tibet',内蒙古:'Inner Mongolia',
  西安:"Xi’an",拉萨:'Lhasa',日喀则:'Shigatse',南木林:'Namling',乌鲁木齐:'Urumqi',伊犁:'Ili',
  克拉玛依:'Karamay',西双版纳:'Xishuangbanna',普洱:'Pu’er',哈尔滨:'Harbin',呼和浩特:'Hohhot',
  鄂尔多斯:'Ordos',准格尔:'Jungar',奈曼旗:'Naiman Banner',乌兰察布:'Ulanqab',察右中旗:'Chahar Right Middle Banner',
  巴彦淖尔:'Bayannur',延边:'Yanbian',吉林市:'Jilin City',朝阳县:'Chaoyang County',衡阳县:'Hengyang County',
  河北:'Hebei',陕北:'Northern Shaanxi',六安:'Lu’an',
  井陉:'Jingxing',长安:'Chang’an',西林:'Xilin',五通桥:'Wutongqiao',
  台北:'Taipei',新竹:'Hsinchu',彰化:'Changhua',芬园:'Fenyuan',南投:'Nantou',埔里:'Puli',澎湖:'Penghu',
  台东:'Taitung',高雄:'Kaohsiung',美浓:'Meinong',嘉义:'Chiayi',新港:'Xingang',宜兰:'Yilan',罗东:'Luodong',
  台南:'Tainan',新竹县:'Hsinchu County',桃园:'Taoyuan',基隆:'Keelung',龙冈:'Longgang',庙口:'Miaokou',
  关西:'Guanxi',麻豆:'Madou',北斗:'Beidou',科右前旗:'Horqin Right Front Banner',兴安盟:'Hinggan League',
  巴音郭楞:'Bayingolin',焉耆:'Yanqi',六枝特区:'Liuzhi',梅县区:'Meixian',红塔区:'Hongta',三角城村:'Sanjiaocheng',
  古蓬镇:'Gupeng',垌心乡:'Dongxin',莲花镇:'Lianhua',南康镇:'Nankang',甘棠镇:'Gantang',灵马镇:'Lingma',
  成团镇:'Chengtuan',三堡镇:'Sanbao',糯垌镇:'Nuodong',岜暮乡:'Bamu',大里镇:'Dali',黎明乡:'Liming',
  南口镇:'Nankou',北界镇:'Beijie',石山镇:'Shishan',灵山镇:'Lingshan',双河镇:'Shuanghe',葛源镇:'Geyuan',
  俄体镇:'Eti',讷南镇:'Nenan',
  深水埗:'Sham Shui Po',铜锣湾:'Causeway Bay',油麻地:'Yau Ma Tei',庙街:'Temple Street',三盏灯:'Three Lamps',
  澳门半岛:'Macao Peninsula',祐汉:'Iao Hon',河边新街:'Rua do Almirante Sérgio',
}
const spell=s=>transcription[s]??pinyin(s,{toneType:'none',nonZh:'consecutive'}).toLowerCase().trim().replaceAll('ü','v')
const towns=new Set(dishes.flatMap(d=>[d.province,...d.place.split('·')]))
const places={}, roman={}, hant={}, chars={}
for(const name of towns){
  const p=spell(name).replace(/ ([aoe])/g,'’$1').replaceAll(' ','')
  places[name]=placeNames[name]??p[0].toUpperCase()+p.slice(1)
}
const termsToSpell=[...Object.keys(terms),...towns,...dishes.flatMap(d=>[d.name,...d.aliases])]
for(const s of termsToSpell) {
  let name=spell(s)
  for(const [place,py] of Object.entries(transcription)){
    if(s.startsWith(place)) name=py+(s.length===place.length?'':' '+spell(s.slice(place.length)))
  }
  roman[s]=name
}
const messages=existsSync('data/i18n/messages.json')?read('i18n/messages'):{}
const strings=[...termsToSpell,...[...read('vessels'),...read('servings')].flatMap(v=>[v.name,v.note]),...dishes.map(d=>d.description),...pairs.flatMap(c=>[c.description,c.relation]),...Object.keys(messages),...Object.keys(read('i18n/graph'))]
for(const s of new Set(strings)){
  const target=traditional(s)
  for(const c of s)if(!(c in chars))chars[c]=traditional(c)
  // A phrase may keep its original spelling even when a character would
  // change in isolation. Preserve 埔里, 里松 and 台州 before the char fallback.
  if(target!==s||[...s].some(c=>chars[c]!==c))hant[s]=target
}
for(const k in chars)if(k===chars[k])delete chars[k]
const data=JSON.stringify({places,roman,hant,chars},null,2)+'\n'
const dest='data/i18n/scripts.json'
if(process.argv.includes('--check'))assert.ok(data===readFileSync(dest,'utf-8'),'转换表已过期，请先运行 npm run locales')
else writeFileSync(dest,data)
console.log(Object.keys(places).length+' places · '+Object.keys(roman).length+' readings · '+Object.keys(hant).length+' traditional strings')
