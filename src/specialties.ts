import { Clay, ink, sequence, tau, type V } from './ceramics.ts'
import { tileSurface } from './serveware.ts'
import type { Dish } from './atlas.ts'

type Mark=(name:string,p:V)=>void

// The bottom of each slice follows the local tangent of the curved tile.
// Leave open gaps between the rows so the fired clay remains visible.
export function panFriedJelly(clay:Clay){
  const random=sequence('Yulu'),j=(s:number)=>(2*random()-1)*s
  clay.surface='crust'
  for(let row=-1;row<=1;row++){
    const z=row*.389, pitch=-Math.atan(.58*z)
    const count=row===0?4:3
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*.455+j(.007),y=tileSurface(z)+.094
      const center:V=[x,y,z]
      const rotation:V=[pitch,j(.051),j(.014)]
      clay.chunk(center,[.211,.091,.169],(u,v,w)=>{
        const spot=Math.cos(17*u+5*w)*Math.sin(8*w+row)+Math.cos(7*u+i)
        if(v<.72)return ink(v<-.71?'#b4580f':'#f3c457')
        return ink(spot>.78?'#af4d0e':spot<-.72?'#ffcb4b':'#e98910')
      },rotation,.21,.017)
      if(clay.fine){
        for(let k=0;k<32;k++){
          const dz=j(.132),dx=j(.181),r=.004+.012*random()**2
          const h=y+.091*Math.cos(pitch)-dz*Math.sin(pitch)
          clay.blob([x+dx,h,z+dz*Math.cos(pitch)+.09*Math.sin(pitch)],
            [r,.003,r*1.2],k%5?'#bd5b0e':'#ffe087',rotation)
        }
      }
    }
  }
}

// Shagumi has a field of tiny toasted grains, distinct from the few large
// stuffed rounds in a bowl of lotus starch dumplings.
export function starchPearls(clay:Clay,mark:Mark){
  const rand=sequence('Qianjiang'),fine=clay.fine,n=fine?306:92
  clay.surface='glass'
  for(let i=0;i<n;i++){
    const a=2.39996*i+.035*(rand()-.5),dist=.885*Math.sqrt((i+.5)/n)+.019*(rand()-.5)
    const x=dist*Math.cos(a),z=dist*Math.sin(a)
    const r=(fine?.041:.075)*(.87+.26*rand())
    const y=-.011+.052*(1-dist*dist)+.032*rand()
    const color=['#f0c378','#ffdfa1','#e89941','#ffebb7'][i%4]
    clay.blob([x,y,z],[r,r*.9,r],color,[0,0,0],fine?1:0)
    if(fine&&i%3===1)clay.blob([x-.23*r,y+.824*r,z+r*.14],[r*.22,r*.047,r*.13],'#fff7d0')
  }
  mark('糖',[.02,.005,.902])
}

// Display one cut face in the front row. The outside is a continuous curved
// skin, with a flat section through the filling and a visible ring of dough.
export function filledRounds(clay:Clay,d:Dish,mark:Mark){
  const rand=sequence(d.name),j=(s:number)=>(rand()*2-1)*s
  const lotus=d.name==='建湖藕粉圆',taro=d.name==='永定芋子包',beidou=d.name==='北斗肉圆'
  const skin=lotus?'#d29a67':taro?'#e8d5b7':beidou?'#e2b887':'#d1a371'
  const filling=d.ingredients.filter(s=>!/粉|芋头|番薯|在来米|酱汁|山芋/.test(s))
  const h=lotus?.245:beidou?.185:.233
  for(let k=0;k<7;k++){
    const a=tau*k/6,rad=k===6?0:.551
    const x=rad*Math.sin(a),z=rad*Math.cos(a),y=h*.68+(k===6?.056:0)
    const width=(beidou?.272:.242)+j(.011)
    const body=beidou?.189:.241
    const open=k===0
    const turn=open?-.34:a
    const local=(u:number,v:number,w:number):V=>[
      x+u,y+v*Math.cos(turn)-w*Math.sin(turn),z+w*Math.cos(turn)+v*Math.sin(turn)]
    clay.surface=lotus||beidou?'glass':'dough'
    if(open){
      clay.patch(clay.fine?48:20,clay.fine?18:8,(u,v)=>{
        const th=tau*u,angle=Math.PI*.5*v
        return local(width*Math.cos(th)*Math.sin(angle),h*Math.sin(th)*Math.sin(angle),-body*Math.cos(angle))
      },skin,true)
      clay.blob(local(0,0,.001),[width,h,.013],skin,[turn,0,0],2)
      clay.blob(local(0,0,.013),[width*.74,h*.75,.011],lotus?'#633619':'#773716',[turn,0,0],2)
      const n=clay.fine?54:15
      for(let q=0;q<n;q++){
        const t=2.4*q,r=.642*Math.sqrt((q+.5)/n),size=(clay.fine?.022:.041)+j(.005)
        const name=filling[q<filling.length?q:Math.floor(rand()*filling.length)]??''
        const tint=lotus?['#633017','#a85f20','#eab54e','#411e13'][Math.floor(rand()*4)]:
          /笋|豆腐/.test(name)?'#edc473':/菇|鳗/.test(name)?'#723213':/虾/.test(name)?'#f67f40':q%4?'#be6836':'#eaa468'
        clay.surface=lotus?'crumbs':'beef'
        const at=local(width*r*Math.cos(t),h*r*Math.sin(t),.029)
        clay.chunk(at,[size*1.17,size,.017],tint,[turn,j(.34),t],.54,.1)
        if(q<filling.length)mark(name,at)
      }
      mark(d.base,local(width*.72,h*.43,0))
    }else if(beidou){
      // Beidou's folded ends give the wrapper a small ingot-like silhouette.
      clay.patch(clay.fine?32:14,clay.fine?24:12,(u,v)=>{
        const th=tau*v,s=2*u-1,r=Math.sqrt(1-s*s)
        return [x+width*s,y+r*h*Math.cos(th)+.114*s**4,z+r*body*Math.sin(th)]
      },skin,false,true)
      clay.surface='oil'
      clay.rope([[x-.211,y+.177,z],[x-.113,y+.189,z+.013],[x,y+.193,z+.016],[x+.114,y+.177,z],[x+.203,y+.166,z+.014]],.032,'#ad4116',14,7,.42)
    }else{
      clay.blob([x,y,z],[width,h,body],skin,[0,a,0],2)
      if(!lotus){
        for(let p=0;p<7;p++){
          const q=tau*p/7
          clay.rope([[x+.099*Math.cos(q),y+h-.026,z+.099*Math.sin(q)],
            [x+.064*Math.cos(q+.35),y+h+.003,z+.064*Math.sin(q+.35)],
            [x,y+h+.013,z]],.014,taro?'#efddc1':'#ddb17d',7,5,.62)
        }
      }
    }
  }
}

export function moldedCake(clay:Clay,d:Dish,mark:Mark){
  const rnd=sequence('cake/'+d.name),j=(s:number)=>(2*rnd()-1)*s
  const fine=clay.fine
  if(d.name==='麻豆碗粿'){
    clay.surface='rice'
    clay.lathe([[.001,-.38],[.568,-.351],[.799,-.193],[.886,-.02],[.883,.061],
      [.841,.092],[.625,.103],[.331,.117],[.001,.117]],'#dfaa6b')
    clay.surface='oil'
    for(let n=0;n<4;n++){
      const path:V[]=[]
      for(let k=-10;k<=10;k++){
        const x=.064*k,z=(n-1.5)*.219+.079*Math.sin(.63*k+n)
        path.push([x,.124-.049*(x*x+z*z),z])
      }
      clay.rope(path,.035,'#78300b',32,8,.23)
    }
    clay.surface='beef'
    for(let n=0;n<(fine?85:19);n++){
      const t=n*2.4,r=.432*Math.sqrt(rnd()),x=.16+Math.cos(t)*r,z=Math.sin(t)*r
      const w=.036+rnd()*.051
      const loc:V=[x,.166+.084*(1-r/.432),z]
      clay.chunk(loc,[w,w*.66,w*.83],n%4?'#a44d1e':'#e3a557',[j(.4),t,j(.42)],.54,.12)
      if(n===0)mark('肉燥',loc)
    }
    clay.surface='plain'
    clay.blob([-.343,.219,.132],[.221,.129,.32],'#fdf1d6',[0,.38,.12],2)
    clay.blob([-.351,.314,.156],[.142,.047,.172],'#f3a216',[0,.38,.12],2)
    mark('鸡蛋',[-.35,.358,.16])
    mark(d.base,[-.21,.114,.54])
  }else if(d.name==='潮阳鲎粿'){
    clay.surface='crust'
    // A peach-shaped mold has two lobes on one end and tapers at the other.
    for(const [x,z,yaw] of [[-.412,-.224,-.46],[.408,-.197,.78],[-.032,.438,2.89]]){
      clay.patch(fine?52:26,fine?19:11,(u,v)=>{
        const a=tau*u,p=Math.PI*(v-.5),t=Math.sin(a)
        const f=.394*Math.cos(p)**.48
        const i=f*Math.cos(a)*(1+.38*t),k=f*(t-.25*Math.max(t,0)**16)
        return [x+Math.cos(yaw)*i-Math.sin(yaw)*k,.123+.163*Math.sin(p),z+Math.sin(yaw)*i+Math.cos(yaw)*k]
      },(x,y,z)=>ink(y<.169?'#ba5d1c':Math.sin(33*x)*Math.cos(38*z)>.42?'#a1480c':'#f4a742'),true)
    }
  }else if(d.name==='双河凉糕'){
    clay.surface='rice'
    clay.lathe([[.001,-.103],[.673,-.091],[.764,.005],[.72,.147],[.656,.233],[.625,.264],[.001,.265]],'#fff2db')
    clay.surface='oil'
    for(let row=-1;row<=1;row++)for(const sideways of [true,false]){
      const q=.325*row,length=Math.sqrt(.392-q*q)
      const at=(x:number,y:number):V=>sideways?[x,y,q]:[q,y,x]
      clay.rope([at(-length-.134,.006),at(-length-.076,.185),at(-length,.263),at(0,.266),
        at(length,.263),at(length+.076,.185),at(length+.134,.006)],.021,'#8f3711',48,7,.68)
    }
    mark('红糖水',[.325,.282,.053])
  }else if(d.name==='甘棠粉利'){
    clay.surface='rice'
    for(let i=0;i<10;i++){
      const a=tau*i/10,x=.558*Math.cos(a),z=.558*Math.sin(a)
      clay.chunk([x,.098,z],[.275,.094,.181],'#fff4df',[.25,-a,-.12],.52,.012)
    }
  }else{
    // Six layers of steamed rice batter, shown along the cut edge.
    clay.surface='rice'
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const x=a*.427,z=b*.427,turn=j(.044)
      for(let layer=0;layer<6;layer++)clay.chunk([x,.026+layer*.048,z],[.2,.025,.202],
        layer%2?'#fff9e4':'#eddeb8',[0,turn,0],.18,.004)
    }
  }
}

// A half-moon pocket has a plump base below a single crimped seam. Scale the
// whole profile for the bite-sized Haifeng form. The oil-fried rice wrapper
// gets a blistered crust while the chive filling shows through a steamed skin.
export function foldedPockets(clay:Clay,d:Dish){
  const rand=sequence(d.name+' pockets'),j=(s:number)=>(2*rand()-1)*s
  const fried=d.method==='油炸',tiny=d.name==='海丰小米',leek=d.name==='潮汕无米粿'
  const rows=tiny?4:3
  for(let row=0;row<rows;row++){
    const z=(row-(rows-1)/2)*(tiny?.361:.456)
    const n=(row===0||row===rows-1?2:3)+(tiny?1:0)
    for(let k=0;k<n;k++){
      const x=(k-(n-1)*.5)*(tiny?.379:.548)
      const a=-.28+j(.112),c=Math.cos(a),s=Math.sin(a)
      const scale=tiny?.68:1
      const local=(u:number,y:number,w:number):V=>[x+scale*(u*c+w*s),y*scale,z+scale*(w*c-u*s)]
      const shape=(t:number,v:number):V=>{
        const u=.285*t,r=Math.sqrt(Math.max(0,1-t*t)),q=v*tau
        const h=.135*r*Math.sin(q),crest=Math.max(0,Math.sin(q))**5
        const y=.079+h+.026*r+.034*crest*r
        const w=.115*t*t+.159*r*Math.cos(q)*(1-.77*crest)+.04*crest
        return local(u,y,w)
      }
      clay.surface=fried?'crust':'rice'
      clay.patch(clay.fine?40:12,clay.fine?20:10,(u,v)=>shape(2*u-1,v),(_,__,___,u,v)=>{
        const variation=Math.sin(28*u+11*v+row)*Math.cos(26*v+k)+.29*Math.sin(u*47+v*34)
        if(fried)return ink(variation>.52?'#da7511':variation<-.56?'#ffce5b':'#f4a021')
        if(leek)return ink(variation>.56?'#7c9450':variation<-.28?'#cad88c':'#e8e6c0')
        return ink(variation>.58?'#d6aa83':tiny?'#fff3dc':'#e8ceb3')
      },false,true)
      const seam:V[]=[]
      for(let i=0;i<=32;i++){
        const t=i/16-1,r=Math.sqrt(1-t*t)
        seam.push(local(t*.287,.082+r*(.208+.007*Math.cos(t*34)),.115*t*t+.039+.015*Math.sin(t*28)))
      }
      clay.rope(seam,scale*.021,fried?'#c7660e':leek?'#ebf0ca':'#fff3d6',clay.fine?64:20,6)
      if(clay.fine&&fried){
        for(let m=0;m<33;m++){
          const u=j(.86),v=j(.235)
          const radius=.004+rand()**2*.014
          clay.blob(shape(u,v),[radius,radius*.72,radius],m%3?'#ffcf5c':'#ca6517')
        }
      }
    }
  }
}

// Xinyi rolls the whole round rice sheet. The narrow ends follow the edge of
// the sheet, in contrast to the straight knife cuts of a typical sliced roll.
export function spindleRolls(clay:Clay,mark:Mark){
  for(let k=-2;k<=2;k++){
    const z=k*.297,half=.857-.071*k*k
    const body=(t:number,a:number):V=>{
      const r=.138*(1.01-Math.abs(t)**2.91)
      return [t*half,.092+r*.79*Math.sin(a),z+r*Math.cos(a)]
    }
    clay.surface='rice'
    clay.patch(clay.fine?32:12,clay.fine?24:10,(u,v)=>body(u*2-1,v*tau),
      (_,__,___,u,v)=>ink(Math.cos(u*44+4*v+k)*Math.sin(v*16+u*8)>.77?'#e6c28a':'#fff6dd'),false,true)
    const seam:V[]=[]
    for(let i=-12;i<=12;i++)seam.push(body(i/12,.83+.48*Math.sin(.22*i)))
    clay.rope(seam,.012,'#ffead0',24,6)
    clay.surface='kernel'
    for(let j=-4;j<=4;j++){
      const p=body(j/6,.94+.36*Math.cos(j+k))
      clay.blob(p,[.024,.013,.017],j%3?'#be7630':'#eecea2')
      if(k===1&&j===1)mark('花生',p)
    }
  }
}
