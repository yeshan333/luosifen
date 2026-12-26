import { RingGeometry } from 'three/webgpu'
import { Clay, ink, sequence, tau, type V } from './ceramics.ts'
import type { Dish } from './atlas.ts'
import { Bed } from './relief.ts'
import { stockOil } from './stock.ts'
import { dress, finishBowl, type Garnish } from './garnish.ts'
import { isShaved, jellyStrips, rolls, scrapedSheet, shortNoodles } from './shapes.ts'
import { plateNoodles, sweep, type Pickup } from './strands.ts'
import { filledRounds, foldedPockets, moldedCake, panFriedJelly, spindleRolls, starchPearls } from './specialties.ts'

export type Form='strands'|'ribbons'|'rolls'|'jelly'|'dumplings'|'short'|'bundle'|'sheets'|'dessert'|'paste'|'rounds'|'flakes'|'cut'|'pearls'|'stuffed'|'cake'|'seared'
export type Marker={name:string, point:V}
export function formOf(d:Dish):Form {
  const {family,method,art,name}=d
  if(name==='长安滤粉')return 'short'
  if(name==='融水刮盆粉')return 'sheets'
  if(name==='乾江沙谷米')return 'pearls'
  if(name==='雨露瓦片凉粉')return 'seared'
  if(/通山包坨|建湖藕粉圆|玉环番粉圆|修水哨子|永定芋子包|北斗肉圆/.test(name))return 'stuffed'
  if(/麻豆碗粿|潮阳鲎粿|双河凉糕|南康水籺|甘棠粉利/.test(name))return 'cake'
  if(/鼎溜粿|鼎边趖|妙峰山咯吱/.test(name))return 'flakes'
  if(/宜昌凉虾|米凉虾|鸡屎藤籺|庆阳凉粉鱼|银针粉/.test(name))return 'short'
  if(/葛根粉|横峰葛粉|关西烧仙草/.test(name))return 'paste'
  if(/藕粉|桄榔粉|石塘山粉糊/.test(name) && !/旱藕/.test(name))return 'paste'
  if(/槐花粉|米苔目冰|粉条冰|张掖鱼儿粉|浆水漏鱼|徐州蛙鱼|淮北娃娃鱼/.test(name))return 'short'
  if(/鸡屎藤粑仔|米粉丸|山粉圆子/.test(name))return 'rounds'
  if(method==='甜食') return 'dessert'
  if(/安远粉皮丝|陡沙河粉丝/.test(name))return 'bundle'
  if(method==='制粉'){
    if(family==='粉皮与拉皮'||family==='河粉与粿条'||/切粉|宽粉/.test(name))return 'cut'
    return /粉坨|粉块|里松蕨粉/.test(name)?'sheets':'bundle'
  }
  if(/鼎边糊|锅巴菜|粿汁|饹馇|簸箕粉|簸箕炊|粉利|假海参/.test(name))return 'flakes'
  if(name==='博白凉拌粉')return 'ribbons'
  if(name==='长汀簸箕粄')return 'rolls'
  if(/洛宁凉粉汤|新疆回族粉汤|定西粉汤/.test(name))return 'jelly'
  if(/叉烧圆子粉|牛华豆腐脑/.test(name))return 'strands'
  if(family==='卷粉与肠粉'||art===9) return 'rolls'
  if(/凉粉|碗托|焖子/.test(family)||[10,36,37,38,39].includes(art))return 'jelly'
  if(art===30||art===40||/饺|圆子|粉果|三角包/.test(name))return 'dumplings'
  if(art===31||/老鼠|苔目|粉虫/.test(name))return 'short'
  if(/河粉|粿条|粉皮|凉皮|宽粉|拉皮|卷筒|老友|切粉|酿皮|扁粉|擀面皮|粉利/.test(name+family.replace('粉条与宽粉','')))return 'ribbons'
  return 'strands'
}
export function flavor(d:Dish) {
  const hot=/辣|红油|辣椒油|糊辣|红汤|酸汤/.test([d.taste,d.name,...d.ingredients].join(''))
  const rice=d.base==='大米'
  const light=/鲜|清|鸡|鱼汤|白汤|鲜甜/.test(d.taste+d.name)
  const soup=/汤|熬|烩/.test(d.method)
  const color=d.name==='普洱豆汤米干'?'#eaba63':d.name==='普洱花生汤米干'?'#f8e8c9':
    d.name==='防城港蟹膏粉'?'#e99923':d.name==='玉林槐花粉'?'#aa4e19':d.method==='甜食'?'#bd5824':soup?
    hot ? (d.art===0?'#bc3508':d.art===6?'#86210d':d.art===19?'#ed511e':'#b92d0e') :
    light?'#f4c676':'#bc641e':hot?'#9d230c':'#874421'
  const strand=rice ? (soup ? '#fff0cd' : d.method==='热炒'?'#e1a455':'#ffe7bb'):
    /红薯|马铃薯/.test(d.base)?'#bb7543':/荞麦|青稞/.test(d.base)?'#ae8149':'#e2d5ae'
  return {soup,hot,light,rice,color,strand}
}

function garnish(item:string):Garnish|undefined {
  if(/鸡屎藤|玫瑰糖浆|木莲籽|爱玉籽|甜荞|绿豆粉浆/.test(item))return
  if(/油豆腐|豆泡|油面筋|油果/.test(item))return 'tofu'
  if(/油辣椒/.test(item))return 'chili'
  if(/汤|骨|油|水|汁|酱|醋|粉条|粉丝|淀粉/.test(item))return
  if(/姜水|鱼露|鸡架|香料|米豆腐|鸡精|米浆|米线|粉皮/.test(item))return
  if(/胡椒|花椒|麻椒/.test(item))return 'spice'
  if(/芝麻/.test(item))return 'sesame'
  if(/肉末|肉沫|肉碎|肉燥|肉臊/.test(item))return 'mince'
  if(/鸭肠|猪肠|粉肠|肥肠/.test(item))return 'intestine'
  if(/肝|鸭胗|内脏/.test(item))return 'organ'
  if(/黄瓜|瓜丝|青瓜/.test(item))return 'cucumber'
  if(/笋/.test(item))return 'shoots'
  if(/花生|坚果|核桃/.test(item))return 'nuts'
  if(/豆豉|黑豆/.test(item))return 'black'
  if(/黄豆|青豆|豌豆|绿豆|红豆/.test(item))return 'beans'
  if(/木耳/.test(item))return 'ear'
  if(/腐竹|豆皮|豆腐皮|皮张/.test(item))return 'curd'
  if(/豆腐|豆泡|豆干|豆卜|面筋/.test(item))return 'tofu'
  if(/椒/.test(item))return 'chili'
  if(/血/.test(item))return 'blood'
  if(/蛋/.test(item))return 'egg'
  if(/丸|圆子|肉圆/.test(item))return 'balls'
  if(/锅烧|烧肉|叉烧|猪蹄|猪脚|扣肉/.test(item))return 'pork'
  if(/牛肉|牛巴|牛腩|牛杂|羊肉|马肉/.test(item))return 'beef'
  if(/鹅|鸡|鸭/.test(item))return 'poultry'
  if(/肉|肝|肠|香肚|排骨|火腿|杂|叉烧/.test(item))return 'meat'
  if(/虾|鱼|蟹|海鲜|鱿|蛤|蚝|贝|蚌|小卷/.test(item))return 'seafood'
  if(/萝卜干|酸|榨菜|腌菜|咸菜|豆角|泡菜|梅菜|芽菜/.test(item))return 'pickles'
  if(/豆芽/.test(item))return 'sprouts'
  if(/葱|韭|香菜|芹/.test(item))return 'scallions'
  if(/蒜|姜/.test(item))return 'garlic'
  if(/菜|蔬|青瓜|黄瓜|薄荷|瓜丝|叶/.test(item))return 'greens'
  if(/菌|菇/.test(item))return 'mushroom'
  if(/果|葡萄|枣|西瓜|山楂|玫瑰/.test(item))return 'fruit'
}

export function makeFood(d:Dish,fine:boolean,lift=true) {
  const clay=new Clay(fine,true)
  const random=sequence(d.name)
  const j=(s:number)=>(random()-.5)*2*s
  const form=formOf(d)
  const theme=flavor(d)
  let pickup:Pickup|undefined
  const markers:Marker[]=[]
  const ingredients:{first:number,end:number,name:string}[]=[]
  const marker=(name:string,point:V)=>{
    if(fine && !markers.some(m=>m.name===name)) markers.push({name,point})
  }
  const dry=d.method==='制粉'
  const sweet=d.method==='甜食'
  const filled=form==='stuffed'||form==='cake'
  const wrapped=form==='rolls'||(form==='dumplings' && !theme.soup)||filled||form==='seared'
  const pureed=/^普洱(豆|花生)汤米干$/.test(d.name)
  const tossed=!theme.soup&&!sweet&&(form==='short'||form==='jelly')
  const dressed=tossed||!theme.soup&&(form==='strands'||form==='ribbons')
  const colorPaste=d.name==='关西烧仙草'?'#39211d':d.base==='葛根'?'#d1aa74':d.name.includes('山粉糊')?'#b46c43':d.name.includes('桄榔')?'#d49969':'#eac4b1'
  const qty=(n:number)=>fine?n:Math.ceil(n*.42)
  const disc=(radius=.88)=>{const a=random()*tau,r=Math.sqrt(random())*radius; return [r*Math.cos(a),r*Math.sin(a)]}
  const white=d.name==='北海鸡屎藤籺'?'#566131':d.name==='玉林槐花粉'?'#f4bf2c':theme.strand
  const soup=theme.color
  // A slightly convex meniscus and droplets of scallion oil.
  const liquid=theme.soup&&!wrapped&&!dry&&form!=='paste'&&!pureed
  const broth=new RingGeometry(.00001,tossed?.753:dressed?.821:.946,
    fine?liquid?216:144:56,fine?liquid?64:41:13)
  broth.rotateX(-Math.PI/2)
  const pos=broth.getAttribute('position')
  const spice=sequence(d.name+' stock')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),p=Math.sin(52*x+14*Math.sin(22*z))
    const rim=Math.max(0,(Math.hypot(x,z)-.896)/.05)
    const wave=(theme.soup?.025+.008*rim*rim:.002)+.0013*p+.001*(spice()-.6)
    const viscous=.081*(1-Math.hypot(x,z))+.011*Math.sin(18*Math.hypot(x,z)+Math.atan2(x,z))
    pos.setY(i,wave+(tossed?-.067:dressed?-.225:form==='paste'?viscous:0))
  }
  broth.computeVertexNormals()
  clay.surface=theme.soup?'broth':'oil'
  if(form!=='seared')clay.add(broth,(x,_,z)=>{
    const r=Math.hypot(x,z)
    const ripple=Math.sin(32*r+2.4*Math.sin(16*x+z*12))+Math.sin(z*72+x*12)*.57+spice()*1.1
    if(pureed)return ink(ripple<-.13?(d.name.includes('花生')?'#decbac':'#d99a3e'):soup)
    if(sweet&&form!=='paste'){
      if(d.art===35)return ink(ripple>.98?'#503125':'#2b1815')
      if(d.art===34&&d.name!=='双河凉糕')return ink(ripple>.98?'#efddaf':'#d7b982')
      return ink(ripple>.95?'#bd7231':'#914217')
    }
    if(dry||wrapped)return ink(r>.87?'#cfc3ad':'#f4eedd')
    if(form==='paste')return ink(colorPaste)
    if(liquid&&theme.hot){
      // A red-oil film leaves islands of golden stock visible between it.
      const oil=.48*Math.sin(x*16-6*z+1.72*Math.cos(22*z+9*x))
        +.43*Math.cos(z*14+x*21+1.31*Math.sin(z*19-8*x))+.21*ripple
      if(r>.924)return ink(oil>.32?'#aa3710':'#6d1f08')
      if(oil>.86)return ink('#eea43e')
      if(oil>.57)return ink('#e36e16')
      if(oil>.122)return ink('#d54a05')
      if(oil<-.544)return ink('#801a05')
      return ink(soup)
    }
    if(r>.916) return ink(theme.hot?'#81200b':'#bf7c43')
    if(ripple>1.76) return ink(theme.hot?'#f15b06':theme.light?'#ffe98a':'#eca248')
    if(ripple<-.17) return ink(theme.hot?'#8e1904':theme.light?'#d59230':'#933917')
    return ink(soup)
  })
  broth.dispose()
  clay.surface='oil'
  if(fine&&liquid)stockOil(clay,d.name,theme.hot)
  else if(!dry && !pureed && theme.soup && form!=='paste') {
    for(let i=0;i<23;i++){
      const a=random()*tau,dist=.92*(i%2?Math.sqrt(random()):.74+random()*.254)
      const x=dist*Math.cos(a),z=dist*Math.sin(a),r=.004+random()**3*.027
      const y=theme.soup?.028:.005
      const tint=i%3===0?(theme.hot?'#ff8209':'#fff1ae'):theme.hot?'#a91a05':'#dfa43e'
      clay.blob([x,y,z],[r,.001+r*.193,r*.94],tint,[0,j(2),0])
      if(fine&&r>.011&&i%3===0)clay.blob([x-r*.31,y+r*.169,z-r*.36],[r*.29,.0018,r*.19],'#ffecaf')
    }
  }

  function noodles(){
    const flat=form==='ribbons', glass=d.family==='粉丝', coarse=/粗|新疆/.test(d.name)
    if(bed){
      marker(d.base,plateNoodles(clay,d,theme,flat,bed,lift,rig=>{pickup=rig}))
      return
    }
    const count=flat?8:glass?26:coarse?11:17
    const radius=(flat?.071:glass?.014:coarse?.041:.025)*(fine?1:1.33)
    const levels=theme.soup?.032:.076
    if(dressed){
      // A tossed dish sits on a mound of noodles. The dressing collects
      // underneath them, leaving a visible strip of porcelain inside the rim.
      for (let i=0;i<qty(14);i++){
        const path:V[]=[],phase=random()*tau
        const r=.567+(i%6)*.05
        for(let k=0;k<17;k++){
          const a=phase+k*tau/16
          const bend=r+.025*Math.sin(a*4+i)
          path.push([bend*Math.cos(a),-.12+i/qty(14)*.17+Math.cos(a*3+i)*.031,bend*Math.sin(a)])
        }
        clay.rope(path,radius*1.25,i%4?white:'#bc743a',fine?44:19,6,flat?.35:1,true)
      }
    }
    // Loose overlapping coils and several parallel strands curling into the broth.
    for(let i=0;i<qty(count);i++){
      const angle=random()*tau, cx=j(.166),cz=j(.145)
      const size=.262+.414*(i/qty(count))**.62
      const turns=1.02+random()*.55
      const points:V[]=[]
      for(let t=0;t<=16;t++){
        const a=angle+t*tau*turns/16
        const r=size+.042*Math.cos(a*4+i)+j(.04)
        points.push([cx+r*Math.cos(a),levels+(i%4)*.012+.052*Math.sin(a*3+i)+j(.02),cz+.96*r*Math.sin(a)])
      }
      clay.rope(points,radius,i%4?white:(theme.rice?'#efc386':'#cb8843'),fine?48:21,fine?7:5,flat?.21:1)
    }
    const n=flat?4:glass?11:7
    for(let i=0;i<qty(n);i++){
      const k=(i-n*.5)*(flat?.067:.045)
      clay.rope([
        [-.35+k,-.015,-.47],[-.23+k,levels+.042,-.29],[k+.044,levels+.122,-.09],
        [k-.052,.16+j(.02),.16],[k-.083,.138,.384],[k+.012,.123,.632],[k+.21,.034,.73],[.40+k,-.04,.675],
      ],radius,white,fine?32:14,fine?8:5,flat?.25:1)
    }
  }

  function roll(){
    if(d.name==='信宜柴枪粉'){spindleRolls(clay,marker);return}
    const sauce=d.ingredients.find(i=>/酱|卤汁/.test(i))
    const fillings=d.ingredients.filter(n=>(garnish(n)||/肉馅|油条|头菜|菜脯/.test(n))&&!(/酱|花生油|辣椒油/.test(n)))
    if(bed){rolls(clay,bed,d,fillings,sauce,marker);return}
    const plain=fillings.length===0&&!d.ingredients.some(i=>/馅|油条/.test(i))
    const sauceTint=sauce?.includes('芝麻')?'#bc7d3e':sauce?.includes('黄皮')?'#ba641e':'#863916'
    const tones=(ingredient:string)=>/菇|耳/.test(ingredient)?'#653427':/虾/.test(ingredient)?'#ee8766':
      /菜|豆|葱/.test(ingredient)?'#6b871c':'#b66948'
    for(let i=-2;i<=2;i++){
      const z=.271*i
      const len=.78-Math.abs(i)*.099
      const yaw=.11+j(.054)
      const y=.117
      clay.chunk([0,y,z],[len,.126,.135],i%2?'#fff3d4':'#fff5de',[0,yaw,0],.73,.12)
      const ends=(s:number):V=>[s*len*Math.cos(yaw),y,z-s*len*Math.sin(yaw)]
      for(const dir of [-1,1]){
        const [x,,zz]=ends(dir)
        const a=fillings[(i+4+dir)%fillings.length]
        const tint=plain?'#dfc290':tones(a??'')
        clay.blob([x,y,zz],[.018,.082,.09],tint,[0,yaw,0])
        const rim:V[]=[]
        for(let k=0;k<=16;k++)rim.push([x+.011*dir,y+.096*Math.sin(k*tau/16),zz+.104*Math.cos(k*tau/16)])
        clay.rope(rim,.016,'#fff1da',fine?20:12,6)
        for(let k=0;k<qty(7);k++){
          const [dy,dz]=disc(.062)
          clay.blob([x+dir*.023,y+dy,zz+dz],[.018,.023,.024],plain?'#ffebc2':k%3?tint:'#eed498')
        }
      }
    }
    if(sauce){
      for(let k=-1;k<=1;k++)clay.rope([[-.285+k*.25,.244,-.63],[-.22+k*.25,.258,-.28],[k*.25,.253,.42],[k*.25+.04,.241,.624]],.024,sauceTint,12,6,.42)

    }

  }
  function triangles(){
    // Steamed three-corner pockets around a small cup of dipping sauce.
    // Each triangular rim surrounds a curved, gathered wrapper.
    const count=7
    const sides=fine?45:18, levels=fine?11:5
    for(let k=0;k<count;k++){
      const angle=tau*k/count
      const apply=(x:number,y:number,z:number):V=>[
        x*Math.cos(angle)-z*Math.sin(angle), y, x*Math.sin(angle)+z*Math.cos(angle)]
      const tri=[[0,.232],[-.321,.756],[.321,.756],[0,.232]]
      const g=new RingGeometry(.0001,1,sides,levels)
      const pos=g.getAttribute('position')
      const rim:V[]=[]
      for(let i=0;i<pos.count;i++){
        const s=i%(sides+1)*3/sides, e=Math.min(2,Math.floor(s)), u=s-e
        const q=Math.floor(i/(sides+1))/levels
        const x=q*((1-u)*tri[e][0]+u*tri[e+1][0])
        const z=.566+q*((1-u)*tri[e][1]+u*tri[e+1][1]-.566)
        const y=.026+.198*Math.sqrt(1-q*q)+.006*Math.sin(17*s+6*q+k)
        const v=apply(x,y,z)
        pos.setXYZ(i,...v)
        if(q===1)rim.push(v)
      }
      g.computeVertexNormals()
      clay.add(g,(x,y,z)=>ink(y<.134?'#ffefcf':Math.sin(x*39+z*14)*Math.cos(48*z)>.45?'#d3aa72':'#efdbb4'))
      g.dispose()
      clay.rope(rim,.021,'#ffefd8',sides,6)
      for(let k=0;k<qty(11);k++){
        const [x,z]=disc(.13)
        clay.blob(apply(x,.206-(x*x+z*z)*1.55,z+.562),[.031,.014,.027],
          ['#cb722f','#869143','#f9d9a8','#ac7350'][k%4])
      }
    }
    clay.lathe([[.001,.014],[.14,.014],[.21,.133],[.21,.146],[.191,.15],[.166,.098],[.001,.098]],'#f8ecce',44)
    clay.blob([0,.121,0],[.195,.019,.195],'#77200a',[0,0,0],1)
    marker(d.base,[0,.22,.521])
  }
  function crystals(){
    if(bed&&isShaved(d)){
      jellyStrips(clay,bed,d,theme.hot,marker)
      return
    }
    const black=d.art===35
    const tints=/木莲冻|爱玉冰|水晶糕|木瓜水/.test(d.name)?['#feeed2','#ffda96','#f3edca']:/梓潼片粉/.test(d.name)?['#86b34f','#789a40']:black?['#251a1a','#361f1a']:sweet?['#ffdc96','#ffeda6','#f3c775']:
      d.art===38?['#4d8544','#81ae62']:[39,36,37].includes(d.art)?['#ebc273','#db9e3e']:['#f1e5c8','#ffefcb']
    const length=sweet?.11:form==='sheets'?.249:.171
    const rows=qty(sweet?46:24)
    for(let i=0;i<rows;i++){
      const [x,z]=disc(.737)
      const y=.062+.162*(1-Math.hypot(x,z)/.72)+j(.052)
      clay.chunk([x,y,z],[length*(1+random()*.41),.081,length*.58],tints[i%tints.length],[j(.48),j(2.8),j(.35)],sweet?.36:.22,.035)
    }
  }
  function cut(){
    // Long soft ribbons, cut sheets and compressed rice skins.
    for(let i=0;i<qty(25);i++){
      const z=(i%qty(9))/qty(9)*1.33-.58
      const len=.79-.46*z*z
      const y=.034+.061*Math.floor(i/qty(9))
      const path:V[]=[]
      for(let n=0;n<=9;n++)path.push([
        len*(n/4.5-1), y+.044*Math.sin(n*.8+i)+j(.018), z+.055*Math.sin(n+i)+j(.023)
      ])
      if(fine)sweep(clay,path,{width:.085,depth:.012,segments:34,phase:i,twist:.37},i%3?'#fffae9':'#ffedce')
      else clay.rope(path,.143,i%3?white:'#f8d49f',14,7,.17)
    }
  }
  function paste(){
    for(let k=0;k<qty(28);k++){
      const [x,z]=disc(.84),r=.008+random()*.016
      const y=.08*(1-Math.hypot(x,z))+.01
      clay.blob([x,y,z],[r*1.65,r*.4,r],k%2?'#ffe2c1':'#cb8b73',[0,j(2),0])
    }
    marker(d.base,[.037,.079,.026])
  }
  function smallPieces(){
    const balls=form==='rounds'
    const green=d.name.includes('鸡屎藤')
    const tint=green?'#678432':balls?'#b97647':d.name==='妙峰山咯吱'?'#d7ac68':d.name.includes('锅巴')?'#cb943e':white
    const count=qty(balls?29:35)
    for(let i=0;i<count;i++){
      const a=i*2.4, r=Math.sqrt((i+.5)/count)*.772
      const pt:V=[r*Math.cos(a),.047+.21*(1-r)+j(.042),r*Math.sin(a)]
      if(balls){
        const radius=(fine?.121:.151)+j(.024)
        clay.blob(pt,[radius,green?radius*.61:radius,radius],tint,[j(.6),a,j(.44)],1)
      }else clay.chunk(pt,[.17,.027,.115],tint,[j(.8),a,j(.66)],.27,.38)
    }
  }
  function bundle(){
    const strands=d.base!=='大米'?'#c7a070':'#ffedcf'
    for(let row=-1;row<=1;row++){
      const z=row*.423
      for(let k=0;k<qty(26);k++){
        const shade=d.name==='天等五彩旱藕粉'
          ?['#ddd8a2','#bd7044','#a7ae62','#ae736b','#88745d'][k%5]:strands
        const off=Math.cos(k*2.4)*.164, h=.168+Math.sin(k*2.4)*.115
        const len=.79-Math.abs(row)*.166+j(.033)
        clay.rope([[-len,h*.71,z+off],[-.42,h,z+off+j(.021)],[.11,h+.038,z+off],[.42,h,z+off],[len,h*.7,z+off]],fine?.020:.039,shade,fine?16:8,6)
      }
      clay.chunk([.016,.191,z],[.077,.175,.21],'#9c311c',[0,.05,-.09],.62)
      clay.chunk([.016,.192,z],[.051,.176,.211],'#d5b05a',[0,.05,-.09],.62)
    }
  }
  function dumplings(){
    if(/三河米饺|海丰小米|潮汕无米粿|青田山粉饺/.test(d.name)){foldedPockets(clay,d);return}
    if(d.name==='贺州三角包'){triangles();return}
    const small=form==='short'
    if(small&&fine){shortNoodles(clay,d,sweet,theme.hot);return}
    for(let k=0;k<(small?qty(56):10);k++){
      const angle=k*.897
      const [x,z]=small?disc(.73):k<7?[.556*Math.cos(angle),.556*Math.sin(angle)]:[.225*Math.cos(angle*2),.225*Math.sin(angle*2)]
      if(small)clay.blob([x,sweet?.008+random()*.026:.04+random()*.092,z],[.18,.049,.044],white,[j(sweet?.09:.44),j(2.7),j(sweet?.13:.41)],1)
      else{
        const y=k<7?.12:.134
        clay.blob([x,y,z],[.256,.204,.203],'#ffe4a4',[0,angle,0],1)
        for(let q=-2;q<=2;q++)clay.blob([x+.057*q,y+.159-q*q*.007,z],[.044,.067,.057],'#ffeeb7',[0,.5*q,0])
      }
    }
  }
  const solids=clay.positions.length
  if(tossed){
    // Only a shallow dressing collects under a tossed dish. Let the glaze
    // show above it, with a small bed of pieces below the upper layer.
    clay.surface='dough'
    for(let i=0;i<qty(38);i++){
      const a=i*2.4,r=.665*Math.sqrt(i/38),x=r*Math.cos(a),z=r*Math.sin(a)
      const y=(.103-.193*r*r)-.086
      const tint=i%3?(theme.hot?'#efb779':'#ead5b3'):theme.hot?'#ce5120':'#ba782f'
      clay.blob([x,y,z],[.184,.081,.108],tint,[j(.21),a,j(.21)])
    }
  }
  const bed=fine?new Bed(clay):undefined
  const mainStart=clay.positions.length
  clay.surface='dough'
  switch(form){
    case 'strands':case 'ribbons':noodles();break
    case 'seared':panFriedJelly(clay);break
    case 'cake':moldedCake(clay,d,marker);break
    case 'pearls':starchPearls(clay,marker);break
    case 'stuffed':filledRounds(clay,d,marker);break
    case 'cut':cut();break
    case 'paste':paste();break
    case 'rounds':case 'flakes':smallPieces();break
    case 'bundle':bundle();break
    case 'sheets':if(d.name==='融水刮盆粉')scrapedSheet(clay,fine);else crystals();break
    case 'jelly':case 'dessert':crystals();break
    case 'rolls':roll();break
    case 'short':case 'dumplings':dumplings();break
  }

  bed?.update()
  if(bed&&!markers.some(m=>m.name===d.base)&&clay.positions.length>mainStart){
    // Both pictured servings carry a mound of dressing in the centre.
    const front=d.name==='融水刮盆粉'||d.name==='长安滤粉'
    marker(d.base,front?bed.anchor(mainStart,-.126,.492):bed.anchor(mainStart,.027,.168))
  }
  const placed: {kind:Garnish, name:string}[]=[]
  if(!dry && !wrapped && !pureed){
    for(const name of d.ingredients){
      if(name===d.base || name+'淀粉'===d.base)continue
      if(sweet && name==='姜')continue
      const kind=garnish(name)
      if(kind && !placed.some(g=>g.kind===kind))placed.push({kind,name})
    }
  }
  // The names on the pins always come from this specific record. The drawn
  // ingredients are stylised and share shapes across similar recipes.
  const featured=d.name==='柳州螺蛳粉'
  if(d.name==='融水刮盆粉'){
    placed.push({kind:'pickles',name:''},{kind:'mince',name:''},{kind:'chili',name:''},{kind:'scallions',name:''})
  }
  if(d.name==='长安滤粉')placed.push({kind:'mince',name:''},{kind:'chili',name:''},{kind:'greens',name:''})
  if (!dry && !sweet && !pureed && !featured && (form==='strands'||form==='ribbons'||form==='short') && placed.length<4) {
    for(const kind of ['scallions','chili','greens','garlic'] as const){
      if(placed.length>=4)break
      if(kind==='chili' && !theme.hot)continue
      if(!placed.some(g=>g.kind===kind))placed.push({kind,name:''})
    }
  }
  if(featured) {
    placed.push({kind:'greens',name:''},{kind:'pickles',name:''})
    marker('螺蛳',[.144,.028,.819])
  }
  const slots: V[]=[[-.533,.16,-.279],[.456,.171,-.387],[-.482,.156,.356],[.482,.163,.352],[.605,.17,-.049]]
  const accents:Partial<Record<Garnish,V>>=d.name==='长安滤粉'?{
    pickles:[.522,.16,.245],scallions:[.31,.173,-.49],mince:[-.067,.169,.027],
    chili:[-.57,.151,.112],greens:[.582,.172,-.243]
  }:d.name==='融水刮盆粉'?{
    pickles:[.53,.166,.104],scallions:[-.241,.16,-.305],mince:[.073,.174,.028],chili:[-.413,.166,.125]
  }:featured?{
    shoots:[-.555,.11,.229], curd:[-.495,.174,-.411], nuts:[-.665,.111,-.098],
    ear:[.493,.111,-.36],greens:[.59,.122,.196],pickles:[-.388,.115,.569]
  }:{}
  function garnishAt(kind:Garnish,name:string,[x,y,z]:V){
    clay.surface='plain'
    const h=y+(form==='rolls'||form==='dumplings'||(form==='jelly'&&!isShaved(d))||sweet?.15:0)
    const loc=(scale=.164):V=>{
      const [dx,dz]=disc(scale)
      return [x+dx,h+.018-.086*Math.hypot(dx,dz)/scale+j(.04),z+dz]
    }
    const cuts=(n:number,fn:(pt:V,index:number)=>void,width?:number)=>{
      for(let i=0;i<qty(n);i++)fn(loc(width),i)
    }
    const start=clay.positions.length
    if(bed&&dress(clay,bed,d,kind,name,[x,h,z])!==false){
      if(name)marker(name,bed.anchor(start,x,z))
      return
    }
    switch(kind){
      case 'curd':
        cuts(7,([xx,yy,zz],i)=>{
          const center:V=[xx,yy+i*.02,zz]
          const rot:V=[j(.73),j(2.7),j(.7)]
          clay.chunk(center,[.187,.036,.125],(_,y,__,u,v)=>ink(y<-.33?'#ce6414':(Math.cos(u*42-v*27)>.54?'#ffdc61':'#ffa321')),rot,.35,.61)
          if(fine)for(let k=0;k<6;k++)clay.blob([xx+j(.098),center[1]+.044+j(.016),zz+j(.093)],[.026,.019,.027],k%2?'#f9971c':'#ffce58')
        },.142)
        break
      case 'ear':case 'mushroom':
        cuts(9,([xx,yy,zz],i)=>{
          const knots:V[]=[]
          for(let k=0;k<13;k++){
            const a=k*tau/13,r=.122+.043*Math.cos(5*a+i)
            knots.push([xx+r*Math.cos(a),yy+.065+i*.005+.06*Math.sin(a*3+i),zz+r*Math.sin(a)])
          }
          clay.blob([xx,yy+.041,zz],[.134,.063,.128],'#35180e',[j(.3),j(2),j(.45)])
          clay.rope(knots,.038,i%2?'#3a1710':'#512116',fine?32:14,6,.74,true)
        })
        break
      case 'shoots':case 'sprouts':case 'cucumber':
        cuts(16,([xx,yy,zz],i)=>{
          const tint=kind==='shoots'?i%2?'#f3a424':'#ffcb5e':'#ffefbb'
          const a=-.46+j(.6),dx=.186*Math.cos(a),dz=.186*Math.sin(a)
          const elevation=yy+i*.007
          clay.rope([[xx-dx,elevation+j(.038),zz-dz],[xx,elevation+.022,zz],[xx+dx,elevation+j(.048),zz+dz]],.031,tint,5,5,.65)
        },.154)
        break
      case 'greens':{
        const side=Math.sign(x)||1
        for(let i=-1;i<=1;i++){
          const a=.63+i*.41
          const endX=x+.165*side*Math.cos(a), endZ=z-.227*Math.sin(a)
          const leaf=[x+.014*side,h+.026,z-.052+i*.097] as V
          const rot:V=[-.24,-a*side,.26*side]
          clay.blob(leaf,[.243,.087,.108],i===0?'#488718':'#286515',rot,1)
          for(let n=-1;n<=1;n++)clay.rope([[x-.117*side,h+.025,z+.176+i*.061],
            [x,h+.123,z+i*.076+n*.021],[endX-.022*side,h+.16-j(.033),endZ+i*.114+n*.04]],
          n? .012:.025,n?'#6b9c18':'#afca41',9,5)
          clay.blob([x-.076*side,h+.053,z+.127+i*.065],[.14,.058,.069],i===0?'#e4ef85':'#99bb30',rot,1)
        }break
      }
      case 'black':case 'beans':case 'nuts':case 'balls':case 'fruit':case 'spice':case 'sesame':
        cuts(kind==='balls'?4:kind==='fruit'?13:22,([xx,yy,zz],i)=>{
          const r=kind==='beans'?.047:kind==='black'?.031:kind==='balls'?.144:.059
          const tint=kind==='beans'?(i%3?'#dfa427':'#f9ca52'):kind==='black'?'#422420':kind==='nuts'?(i%3?'#ac3b0d':'#e4741b'):kind==='fruit'?(i%2?'#cf2016':'#f77939'):'#ffde9e'
          const pos:V=[xx,yy+(kind==='balls'?.053:i*.004),zz]
          clay.blob(pos,[r*(kind==='nuts'?1.3:1),r*.94,r],tint,[j(1),j(3),j(.64)],fine&&kind==='balls'?1:0)
        },kind==='balls'?.231:.191)
        break
      case 'garlic':case 'mince':case 'pickles':case 'tofu':case 'blood':
        cuts(kind==='blood'||kind==='tofu'?6:19,([xx,yy,zz],i)=>{
          const tint=kind==='blood'?'#762e21':kind==='tofu'?'#efad45':kind==='garlic'?'#f7dc94':i%3?'#72851e':'#9a6610'
          const s=kind==='blood'||kind==='tofu'?.112:.042
          clay.chunk([xx,yy+i*.009,zz],[s*1.19,s*.79,s*.9],tint,[j(.75),j(2.9),j(.75)],.27,kind==='tofu'?.16:.05)
        })
        break
      case 'poultry':case 'pork':case 'meat':case 'beef':case 'organ':case 'intestine':{
        const pork=kind==='pork', beef=kind==='beef'
        const outside=beef?'#672508':pork?'#a33709':kind==='poultry'?'#d58b2f':'#9c4825'
        const center=beef?'#ae5830':pork?'#de9a58':kind==='poultry'?'#ffda89':'#e1906b'
        const axis=Math.atan2(z,x)
        for(let i=0;i<(fine?5:4);i++){
          const t=(i-2)*.113
          const xx=x+Math.sin(axis)*t, zz=z-Math.cos(axis)*t
          const rot:V=[.381,-axis,.1+j(.136)]
          const height=h+.037+(2-i)*.017
          clay.chunk([xx,height,zz],[.238,.045,.139],(u,v,w)=>{
            if(Math.abs(u)>.94||Math.abs(w)>.94||v<0)return ink(outside)
            return ink(pork&&w<-.21?'#ffd495':(Math.sin(w*14+u*6+i)>.77)?'#eaae69':center)
          },rot,pork?.4:.69,.114)
          if(fine && pork)clay.rope([[xx-.156*Math.cos(axis),height+.032,zz-.156*Math.sin(axis)],[xx,height+.06,zz],[xx+.172*Math.cos(axis),height+.032,zz+.172*Math.sin(axis)]],.019,'#efbc78',6,5)
        }break
      }
      case 'egg':
        for(let i=-1;i<=1;i+=2) {
          clay.blob([x+i*.126,h,z+i*.055],[.156,.138,.2],'#fff4c7',[j(.3),j(1),0],1)
          clay.blob([x+i*.126,h+.108,z+i*.055],[.082,.039,.096],'#ed910e')
        }
        break
      case 'seafood':{
        for(let i=0;i<3;i++){
          const arc:V[]=[], cx=x+(i-1)*.137,cz=z+(1-i)*.095
          for(let k=0;k<8;k++){
            const a=k*tau/10+i
            arc.push([cx+Math.cos(a)*.125,h+.019+i*.039,cz+Math.sin(a)*.126])
          }
          clay.rope(arc,.063,(_,__,___,u)=>ink(Math.cos(u*tau*5)>.34?'#f66826':'#ffddad'),24,8)
        }break
      }
      case 'scallions':case 'chili':{
        const red=kind==='chili'
        cuts(14,([xx,yy,zz],i)=>{
          const tint=red?'#df2109':i%2?'#a2c934':'#388016'
          const r=red?.051:.032
          clay.blob([xx,yy+.069,zz],[r,r*.54,r],tint)
          if(fine)clay.blob([xx,yy+.083,zz],[r*.55,r*.36,r*.55],red?'#fc951c':'#8da526')
        },.217)
      }
    }
    if(name)marker(name,bed&&clay.positions.length>start?bed.anchor(start,x,z):[x,h+.113,z])
  }
  placed.slice(0,featured?6:5).forEach(({name,kind},index)=>{
    const first=clay.positions.length/3
    garnishAt(kind,name,accents[kind]||slots[index])
    const end=clay.positions.length/3
    if(fine&&first<end&&name&&markers.some(m=>m.name===name))ingredients.push({first,end,name})
  })

  if(!dry && !sweet && !wrapped && !pureed){
    if(bed)finishBowl(clay,bed,d,theme.hot)
    else for(let i=0;i<qty(26);i++){
      const [x,z]=disc(.72),r=.014+random()*.019
      const color=theme.hot&&i%3===1?'#eb2508':i%2?'#94ba24':'#337213'
      const y=.149+.033*Math.cos(z*9+x*2)
      clay.blob([x,y,z],[r*1.3,r*.73,r],color,[j(.51),j(3),j(.5)])
    }
  }
  const stock=d.ingredients.find(i=>/汤底|骨汤|鱼汤|鸡汤|肉汤|高汤|清汤|螺汤/.test(i))
  if(theme.soup && stock && markers.length<5)marker(stock,[.052,.028,.833])
  if(!markers.some(m=>m.name===d.base))marker(d.base,[.027,sweet&&form==='short'?.047:.162,.168])
  // Fit loose folds and stray garnish against the inner wall. Leave the
  // meniscus and lifted noodles alone. The bend eases out above the lip.
  const p=clay.positions
  for(let i=solids;i<p.length;i+=3){
    const y=p[i+1]
    if(y>.19)continue
    const start=.88+Math.min(0,y)*.42
    const square=p[i]*p[i]+p[i+2]*p[i+2]
    if(square<=start*start)continue
    const r=Math.sqrt(square),end=start+.05*Math.tanh((r-start)/.05)
    const blend=Math.min(1,(.19-y)/.08)
    const scale=1-blend*(1-end/r)
    p[i]*=scale
    p[i+2]*=scale
  }
  if(bed)bed.shade()
  else clay.season()
  const steam=liquid&&!/冰|冷|凉拌|凉汤|冷淘/.test(d.name+d.method)
  return {geometry:clay.finish(),markers,ingredients,form,pickup,steam,
    broth:liquid?{end:solids/3,surface:pos.count,color:soup}:undefined}
}
