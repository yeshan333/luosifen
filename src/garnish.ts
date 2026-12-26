import { Clay, ink, sequence, tau, type V, type Paint } from './ceramics.ts'
import type { Bed } from './relief.ts'
import { bound } from './layout.ts'
import type { Dish } from './atlas.ts'
import { carve } from './cuts.ts'

export type Garnish='shoots'|'nuts'|'beans'|'chili'|'greens'|'scallions'|'curd'|'ear'|'tofu'|'meat'|
  'beef'|'poultry'|'pork'|'seafood'|'blood'|'egg'|'balls'|'pickles'|'black'|'mushroom'|'sprouts'|'fruit'|'garlic'|
  'mince'|'organ'|'intestine'|'cucumber'|'spice'|'sesame'

// Local coordinates are shared by a vegetable's surface, stem and veins.
function axes(x:number,y:number,z:number,yaw:number,roll=0,tilt=0) {
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(roll),s=Math.sin(roll)
  return (u:number,h:number,w:number):V=>{
    const dz=w*c+h*s
    return [x+a*u-b*dz,y+h*c-w*s+u*tilt,z+b*u+a*dz]
  }
}

export function scatterRing(clay:Clay,center:V,red:boolean,r:number,j:(n:number)=>number,seed=false){
  const [x,y,z]=center
  const at=axes(x,y,z,j(3),j(.59),j(.26))
  const depth=r*(.2+Math.abs(j(.39)))
  const angle=j(.36)
  const profile=[[.57,-.99],[.91,-1],[1,-.74],[1,.77],[.94,1],[.69,1],[.55,.84],[.55,-.87],[.57,-.99]]
  const dark=red?'#a91903':'#367817', outside=red?'#ed2506':'#549c23'
  const fresh=red?'#ff6820':'#b8e35a', inside=red?'#ba2508':'#558320'
  clay.surface=red?'pepper':'leaf'
  clay.patch(red?19:12,profile.length-1,(u,v)=>{
    const [f,h]=profile[Math.round(v*(profile.length-1))]
    const a=u*tau,bend=r*f*(1+.11*Math.sin(3*a+angle*9))
    return at(bend*Math.cos(a)*1.14,h*depth+Math.sin(a)*angle*r,bend*Math.sin(a)*.93)
  },(_,__,___,u,v)=>ink(v<.16?dark:v<.486?outside:v<.76?fresh:inside),true,true)
  if(red&&seed){
    const p=at(.018,depth*.31,.002)
    clay.blob(p,[r*.32,.003,r*.22],'#ffe196',[j(.7),j(2),j(.35)])
  }
}

export function dress(clay:Clay,bed:Bed,d:Dish,kind:Garnish,name:string,[x,y,z]:V){
  const rand=sequence(d.name+' / '+kind+name)
  const j=(s:number)=>(rand()-.5)*2*s
  const top=bed.support(x,z)
  const loose=d.name==='融水刮盆粉'||d.name==='长安滤粉'
  const liuzhou=d.name==='柳州螺蛳粉'
  const h=bound(top,Math.max(.016,y-.116),y+.036)
  const pile=(i:number,count:number,r:number,extra=0):V=>{
    const a=i*2.39996+j(.34), rho=Math.sqrt((count-i-.5)/count)
    const dx=Math.cos(a)*rho*r,dz=Math.sin(a)*rho*r
    const rest=bed.support(x+dx,z+dz)
    return [x+dx,Math.max(rest-.015,h*(.66+i*.34/count))+extra+j(.012),z+dz]
  }
  switch(kind){
    case 'curd':{
      clay.surface='curd'
      const fried=!/豆皮|皮张/.test(name)
      for(let i=0;i<8;i++){
        const [px,py,pz]=liuzhou&&i===5?[.39,.107,.55]:pile(i,8,liuzhou?.196:.16,i*.014)
        const at=axes(px,py+.012,pz,j(2.7),j(.91),j(.38))
        const len=(liuzhou?.167:.134)+rand()*.063, width=(liuzhou?.108:.084)+rand()*.045
        const phase=rand()*tau
        const chip=(u:number,v:number):V=>{
          const s=2*u-1,t=1-2*v
          const curl=.021*Math.sin(5*t+phase+s*3)+.023*Math.sin(4*s+phase-t)
          const crinkle=.009*Math.cos(12*s+6*t+phase)*Math.cos(t*8)+.005*Math.sin(13*t+15*s)
          const puff=.012*Math.sin(s*16+t*8+i)*Math.cos(t*16+i)
          return at(len*s*(1+.038*Math.sin(t*9+phase)-.09*t*t),
            curl+(fried?crinkle+puff:0)+(.024+.024*Math.sin(phase))*(s*s+t*t),
            t*width*(1+.093*Math.sin(s*7+phase))+.019*Math.sin(s*5+phase))
        }
        const paint:Paint=(_,__,___,u,v)=>{
          const edge=Math.max(Math.abs(u-.5),Math.abs(v-.5))
          const ridge=Math.cos(14*v+4*u+phase)*Math.sin(11*u-v)
          if(!fried)return ink(ridge>0?'#ffe19d':'#efc272')
          return ink(edge>.478?'#ffda81':ridge>.49?'#ffe491':ridge<-.51?'#df7b18':i%3?'#ffbf52':'#f9a329')
        }
        clay.patch(fried?29:20,fried?23:14,chip,paint)
        for(const end of [0,1]){
          const edge=Array.from({length:21},(_,k)=>chip(k/20,end))
          clay.rope(edge,.0048,end?'#ffc654':'#ec8c15',21,5)
        }
        if(fried)for(let m=0;m<(liuzhou?41:23);m++){
          const p=chip(rand(),rand()),r=.005+rand()**2*.016
          clay.blob(p,[r*1.31,r*.72,r],m%4?m%3?'#ffd16b':'#ffe59c':'#df7915',[j(.78),j(2.83),j(.57)])
        }
      }
      return
    }
    case 'ear':{
      // Thin, curled, scalloped lobes with a russet cut edge.
      clay.surface='ear'
      if(liuzhou){
        // Folded, unevenly cut strips with thin amber edges. Keep the heap
        // low enough for the back of the lifted bundle to clear it.
        for(let i=0;i<19;i++){
          const [px,py,pz]=pile(i,19,.183,.0047*i)
          const at=axes(px,py+.014,pz,-.34+j(1.22),j(1.1),j(.22))
          const len=.117+rand()*.079,w=.023+rand()*.037,a=rand()*tau
          const strip=(u:number,v:number):V=>{
            const s=2*u-1,t=2*v-1
            const fold=Math.sin(s*5.7+a+t*.64)
            return at(len*s+.015*Math.sin(s*4+a),
              .041*fold+.027*t*t+.01*Math.cos(7*s+t+a),
              w*t*(1+.24*Math.sin(s*9+2*a))+.039*Math.sin(s*3+a))
          }
          clay.patch(24,8,strip,(_,__,___,u,v)=>ink(v<.01||v>.99?'#713623':
            Math.sin(13*u-4*v+i)>.32?'#42201d':i%2?'#301c17':'#271417'))
          for(const v of [0,1])clay.rope(Array.from({length:21},(_,k)=>strip(k/20,v)),
            .0038,i%2?'#69301d':'#562619',21,5)
        }
        return
      }
      for(let i=0;i<9;i++){
        const [px,py,pz]=pile(i,9,.181,.008*i)
        const at=axes(px,py-.015,pz,j(3.1),j(.59),j(.45))
        const phase=i*2.37
        const cup=(u:number,v:number):V=>{
          const a=u*tau, w=.006+(.092+.027*Math.sin(1.87*i))*v
          const fold=Math.cos(3*a+phase+1.82*v)*.71+Math.sin(a*6-2.3*phase)*.29
          const r=w*(1+.29*fold-.095*Math.cos(3*a+phase))
          return at(r*Math.cos(a)*1.53,.076*v*v+.031*v*Math.sin(a*3+phase)-fold*v*.045,r*Math.sin(a)*.86)
        }
        clay.patch(64,13,cup,(_,__,___,u,v)=>ink(v>.91?'#56281d':v<.38?'#231616':Math.cos(10*u+i)>.34?'#30191a':'#44251c'),true)
        clay.rope(Array.from({length:42},(_,k)=>cup(k/42,1)),.0038,i%2?'#803c20':'#583225',64,6,1,true)
      }
      return
    }
    case 'mushroom':
      clay.surface='ear'
      for(let i=0;i<6;i++){
        const [px,py,pz]=pile(i,6,.18,.015*i)
        const a=j(2)
        clay.blob([px,py+.021,pz],[.043,.079,.039],'#e9bb78',[a*.21,a,.48])
        clay.blob([px,py+.07,pz],[.106,.054,.089],(_,y)=>ink(y<-.18?'#f7d59b':'#693219'),[.06,a,.38],1)
      }
      return
    case 'shoots':case 'sprouts':case 'cucumber':{
      const shoots=kind==='shoots', green=kind==='cucumber'
      clay.surface='bamboo'
      const tones=green?['#b6d743','#d6eb87','#e0edd1','#659f34']:shoots?['#ffd58a','#e5a957','#ffdfa0','#eba55d','#ffedb1']:['#f0deb4','#fff1d7','#fff8d5']
      const amount=shoots?23:19
      for(let i=0;i<amount;i++){
        const [px,py,pz]=pile(i,amount,liuzhou?.193:.154,.0051*i)
        const at=axes(px,py,pz,-.66+j(shoots?.98:.72),j(.64),j(.33))
        const len=.124+rand()*.109,width=(shoots||green?.015:.008)+rand()*.011
        const bend=j(.028), raise=j(.032)
        const shape=(u:number,v:number):V=>{
          const s=2*u-1,t=v*tau
          const square=(x:number)=>Math.sign(x)*Math.abs(x)**.48
          const r=(.98+.14*s)*width*(1-(shoots?.23:.72)*Math.abs(s)**9)
          return at(s*len+(shoots?.008*Math.sin(t+i)*s**6:0),.011+.01*Math.sin(s*3+i)+raise*s*s+.64*r*square(Math.sin(t)),
            bend*Math.sin(s*2+i)+r*square(Math.cos(t)))
        }
        const tint=tones[i%tones.length]
        clay.patch(13,8,shape,(_,__,___,u,v)=>ink(green&&v<.19?'#487e18':u>.96?'#ffdb8a':tint),false,true)
        if(!shoots&&!green)clay.blob(shape(1,0),[.025,.015,.022],'#f2cd40')
        if(shoots){
          for(const t of [.17,.32])clay.rope(Array.from({length:10},(_,k)=>shape(.048+k*.1,t)),.0015,'#ffefbb',10,4)
          for(const u of [0,1])clay.patch(8,1,(s,v)=>v?shape(u,s):shape(u,.5),'#ffa948')
        }
      }
      return
    }
    case 'greens':{
      clay.surface='leaf'
      const side=x<0?-1:1
      for(let i=0;i<4;i++){
        const a=(i-1.5)*.39
        const at=axes(x,z<-.1?h+.025:h+.017,z,side===1?a-1.04:Math.PI-a+1.04,j(.39),.16+j(.14))
        const len=.4+j(.045)
        const leaf=(u:number,v:number):V=>{
          const t=1-2*v
          const w=(.03+.116*Math.sin(Math.PI*u)**.61)*(.79+.31*u)
          const wave=.015*Math.sin(23*u+3*t+i)+.012*Math.sin(u*38-t*7+i)
          return at(u*len-.177,.045*Math.sin(3.2*u)+.048*t*t+wave*(.24+t*t)+.024*u,w*t*(1+.098*Math.cos(u*22+i))+.017*Math.sin(7*u+i))
        }
        clay.patch(29,16,leaf,(_,__,___,u,v)=>ink(u<.15?'#bccf44':u<.31?'#83b132':Math.abs(v-.5)>.415?'#275619':i%2?'#3f891a':'#559a1d'))
        for(let side=-1;side<=1;side+=2)for(let k=0;k<5;k++){
          const pts:V[]=[]
          for(let q=0;q<9;q++)pts.push(leaf(.174+.126*k+.19*q/8,.5+.41*side*q/8))
          clay.rope(pts,.0037,'#8fbc39',9,5)
        }
        const line=Array.from({length:18},(_,k)=>leaf(k/20,.5))
        clay.rope(line,.009,'#a8c445',21,7)
        const start=leaf(.048,.5)
        clay.blob(start,[.119,.043,.043],(_,v)=>ink(v>.45?'#e6f3a1':'#abcf4b'),[0,side===1?1.04-a:a-1.04,.32],1)
      }
      return
    }
    case 'nuts':case 'beans':case 'black':{
      clay.surface='kernel'
      const nuts=kind==='nuts', black=kind==='black', red=name.includes('红豆')
      const count=nuts?18:black?28:23
      for(let i=0;i<count;i++){
        const r=(nuts?.052:black?.029:.043)*(1+j(.124))
        let [px,py,pz]=pile(i,count,liuzhou?.207:.177,r*.53+.0051*i)
        if(nuts&&liuzhou&&i%5===2){
          px+=.44
          pz+=.71
          py=bed.support(px,pz)+r*.72
        }
        const at=axes(px,py,pz,j(3),j(1.3),j(.54))
        const tint=black?'#392113':red?'#a7341a':nuts?['#be4b1d','#973215','#d15921','#b0310e'][i%4]:i%3?'#edaf34':'#ffca52'
        const skin=(u:number,v:number):V=>{
          const a=u*tau,b=(v-.5)*Math.PI
          const f=Math.sin(b),l=.001+Math.cos(b)
          const w=l*r*(nuts?1.04-.26*Math.exp(-29*(f+.085)**2):1)
          return at(f*r*(nuts?1.5:1.12),w*.91*Math.sin(a),w*Math.cos(a)+.15*r*f*f)
        }
        clay.patch(nuts?18:11,nuts?15:10,skin,(_,__,___,u,v)=>ink(nuts&&(i===9||Math.abs(u-.29)<.102&&Math.sin(v*11+i)>.51)?'#ffd58b':tint),true)
        const line=Array.from({length:6},(_,k)=>skin(.25,.28+k*.076))
        clay.rope(line,r*.038,nuts?'#802309':black?'#1a1109':'#c98822',7,4)
      }
      return
    }
    case 'pickles':{
      clay.surface='bamboo'
      const light=/萝卜|榨菜|酸菜/.test(name)
      for(let i=0;i<27;i++){
        const pos=pile(i,27,loose?.218:.156,.015+i*.0028)
        const a=j(2), r=.029+rand()*.019
        const at=axes(...pos,a,j(1.12),j(.57))
        if(liuzhou){
          const rad=r*.81,len=r*(.87+rand()*.71)
          const profile=[[-1,.01],[-1,.88],[-.92,1],[.77,1],[.98,.95],[1,.78],[.94,.5],[.7,.27],[.64,.01]]
          clay.patch(16,8,(u,v)=>{
            const [h,s]=profile[Math.round(v*8)],a=u*tau
            const radius=rad*s*(1+.082*Math.sin(3*a+i)+.063*Math.cos(5*a+2*i))
            return at(radius*Math.cos(a),len*h+.14*rad*Math.sin(a),radius*Math.sin(a)*.89)
          },(_,__,___,u,v)=>ink(v>.91?'#706127':v>.67?'#c6b953':v>.5?'#a79c2a':i%3?'#798021':'#67731d'),true)
          continue
        }
        clay.patch(12,6,(u,v)=>{
          const theta=tau*u, k=(1+.064*Math.sin(4*theta+i))*r
          const s=v<.667?1:.72
          return at(k*s*Math.cos(theta),r*(v<.666?v*3-1:3-v*3),k*s*Math.sin(theta))
        },(_,__,___,u,v)=>ink(v>.79?'#736019':v>.49?'#c7af4d':light?'#a18f2e':i%3?'#85901f':'#689127'),true)
      }
      return
    }
    case 'chili':case 'scallions':{
      const red=kind==='chili'
      if(/洋葱/.test(name)){
        clay.surface='leaf'
        for(let i=0;i<6;i++){
          const at=axes(...pile(i,6,.106,i*.011),j(3),j(.49))
          clay.patch(21,12,(u,v)=>{
            const a=u*3.36+i,b=v*tau,r=.129+.014*Math.cos(b)
            return at(r*Math.cos(a),.032*Math.sin(b)+.018*Math.sin(a),r*Math.sin(a))
          },(_,__,___,u,v)=>ink(Math.cos(v*tau)>.78&&i%2?'#c48886':'#ffedda'),false,true)
        }
        return
      }
      for(let i=0;i<17;i++){
        const pos=pile(i,17,.198,.012+i*.004)
        scatterRing(clay,pos,red,(red?.043:.026)+j(.01),j,i%2===1)
      }
      return
    }
    case 'garlic':case 'spice':case 'mince':case 'sesame':{
      clay.surface='crumbs'
      const mince=kind==='mince',spice=kind==='spice',sesame=kind==='sesame'
      const count=sesame?79:mince?(loose?98:56):spice?31:33
      for(let i=0;i<count;i++){
        const pos=pile(i,count,sesame?.256:mince&&loose?.298:.138,mince?.012+(i/count)*.112:sesame?0:.015+i*.0019)
        const a=j(3), r=(mince?.039:spice?.018:.028)*(1+j(.32))
        if(sesame)clay.blob(pos,[.014,.006,.008],'#ffebbe',[.1,a,j(.4)])
        else if(spice)clay.blob(pos,[r,r,r],i%2?'#852c10':'#5d2011',[.4,a,j(.4)])
        else clay.chunk(pos,[r*1.26,r*.67,r],mince?(i%3?'#9b431f':'#ce722d'):i%3?'#ffe49d':'#fada8a',[j(.52),a,j(.61)],.53,mince?.28:.167)
      }
      return
    }
    case 'tofu':case 'blood':{
      const blood=kind==='blood'
      const puff=!blood&&/油|泡|卜|筋/.test(name)
      clay.surface=blood?'glass':puff?'crust':'dough'
      const count=blood?6:5
      for(let i=0;i<count;i++){
        const a=i*2.4,dx=i?.145*Math.cos(a):0,dz=i?.136*Math.sin(a):0
        const y0=i?Math.max(h-.04,bed.at(x+dx,z+dz))+.039:h+.164
        const w=.078+j(.01),t=.109+j(.012)
        const center:V=[x+dx,y0,z+dz]
        const angle:V=[j(.49),a,.17+j(.47)]
        if(blood){
          clay.chunk(center,[t*1.1,w*.86,w*1.15],(u,v,k)=>ink(v>.88?'#964a33':u<-.92||k<-.92?'#4f170f':'#712219'),angle,.265,.025)
        }else if(puff){
          clay.chunk(center,[t,w,.096],(u,v,k)=>ink(v<-.62?'#a64c0a':v>.81&&Math.sin(u*8+k*7)>-.33?'#ffe69d':'#e59a31'),angle,.48,.11)
          const at=axes(...center,-a,angle[0],angle[2])
          for(let dot=0;dot<26;dot++){
            const u=j(t*.79),v=j(w*.7),r=.008+j(.005)
            clay.blob(at(u,w*.987,v),[r*1.17,r*.59,r],dot%2?'#bb6710':'#f9c569')
          }
        }else clay.chunk(center,[t,w*.6,w],(u,v)=>ink(v>.7?'#fff6c5':u<-.77?'#cc8d38':'#edd6a0'),angle,.31,.026)
      }
      return
    }
    case 'egg':{
      const small=/鹌鹑/.test(name)
      const brine=/卤|茶叶/.test(name)
      const coating=brine?'#c77c37':'#f7ead3'
      clay.surface='dough'
      if(small){
        for(let i=0;i<4;i++){
          const c=pile(i,4,.142,.078)
          clay.blob(c,[.089,.089,.11],coating,[j(.5),j(2),j(.36)],1)
        }
        return
      }
      for(const sign of [-1,1]){
        const at=axes(x+sign*.131,h+.083,z+sign*.061,.51,.36,sign*.243)
        clay.patch(32,16,(u,v)=>{
          const a=tau*u, b=Math.PI*.5*v
          return at(.131*Math.cos(a)*Math.sin(b),-.132*Math.cos(b),(.173-.012*Math.sin(a))*Math.sin(a)*Math.sin(b))
        },coating,true)
        clay.patch(32,12,(u,v)=>{
          const a=tau*u
          return at(.131*v*Math.cos(a),.016*(1-v*v),(.173-.012*Math.sin(a))*v*Math.sin(a))
        },'#fffce1',true)
        clay.surface='crumbs'
        clay.blob(at(0,.012,-.013),[.087,.024,.092],(_,v)=>ink(v>.79?'#ffa621':'#ec7611'),[-.36,-.51,.21*sign],2)
        clay.surface='dough'
      }
      return
    }
    case 'seafood':{
      clay.surface='dough'
      if(name==='小卷'){
        // The cut tube remains open. A narrow strip of the mottled skin
        // survives on the outside of the blanched squid.
        for(let i=0;i<6;i++){
          const angle=i*tau/6
          const u=x*.62+.291*Math.cos(angle),w=z*.36+.237*Math.sin(angle)
          const at=axes(u,Math.max(bed.support(u,w),h)+.063, w,angle+.3,j(.48),j(.22))
          const r=.125+j(.016)
          clay.patch(38,12,(a,b)=>{
            const q=a*tau,t=b*tau,radius=r+.029*Math.cos(t)+.006*Math.sin(3*q)
            return at(1.18*radius*Math.cos(q),.045*Math.sin(t),radius*Math.sin(q))
          },(_,__,___,a,b)=>ink(Math.cos(b*tau)>.29?Math.cos(a*147+i)>0?'#a93526':'#da6549':'#fff1d3'),true,true)
        }
      }else if(name==='小鱼仔'){
        clay.surface='crust'
        for(let i=0;i<5;i++){
          const w=-.39+i*.188
          const at=axes(x*.54,h+.058+.059*Math.sin(i*1.18),w,-.33+j(.15),j(.24))
          const point=(u:number,v:number):V=>{
            const r=.085*Math.sin(Math.PI*u)**.66*(1.38-u)
            return at(.597*(u-.5),.76*r*Math.sin(v),r*Math.cos(v)+.035*Math.sin(4*u))
          }
          clay.patch(28,14,(u,v)=>point(u,v*tau),(_,__,___,u,v)=>
            ink(Math.sin(57*u+11*v)>.56?'#9c4712':Math.cos(v*tau)<-.6?'#87411c':'#e38a22'),false,true)
          for(let j=-3;j<=3;j++)clay.rope([at(.23,.002,0),at(.325,.005,j*.014),at(.391,.011,j*.028)],.014,'#ba621d',6,5,.65)
          clay.blob(at(-.213,.053,.032),[.018,.011,.019],'#43200e')
        }
      }else if(name==='蟹膏'){
        clay.surface='crumbs'
        for(let i=0;i<94;i++){
          const a=i*2.4,r=Math.sqrt(rand())*.42
          const u=x*.39+Math.sin(a)*r,w=z*.68+Math.cos(a)*r
          const s=.012+rand()**2*.049
          clay.chunk([u,Math.max(h,bed.at(u,w))+.013+s*.53,w],[s*1.32,s,s*.96],
            i%4===1?'#ee5e01':i%3?'#ff9513':'#f9be40',[j(.5),a,j(.75)],.59,.22)
        }
      }else if(/虾|海鲜/.test(name)){
        for(let i=0;i<3;i++){
          const at=axes(x+(i-1)*.128,h+.028+i*.038,z+(1-i)*.082,i*.9-.83,j(.43))
          const point=(v:number,r:number):V=>{
            const a=3.93*v-.84
            return at(Math.cos(a)*r,.04*Math.sin(a),Math.sin(a)*r)
          }
          clay.patch(40,14,(u,v)=>{
            const a=3.93*u-.84,b=tau*v
            const width=(.047+.023*Math.sin(3.9*u))*(.96+.067*Math.cos(u*tau*6))*(1-.52*u**5)
            return at(Math.cos(a)*(.112+width*Math.cos(b)),.04*Math.sin(a)+width*Math.sin(b),Math.sin(a)*(.112+width*Math.cos(b)))
          },(_,__,___,u,v)=>ink(Math.cos(u*tau*6)>.42?'#fff1c4':Math.cos(v*tau)<-.41?'#ffc395':'#f2581f'),false,true)
          for(let k=0;k<3;k++){
            const p=point(.99,.084+k*.027)
            clay.blob([p[0],p[1],p[2]],[.024,.019,.056],'#eb5721',[.26,i*.92-.73+k*.36,.27],1)
          }
        }
      }else{
        for(let i=0;i<5;i++){
          const c=pile(i,5,.143,.029+i*.014)
          const fish=/鱼|鳝/.test(name)
          clay.chunk(c,[fish?.145:.104,.041,.071],(u,v,w)=>ink(fish&&w<-.764?'#4b392e':Math.sin(u*21+v*3)>.64?'#ecd1a2':'#fff3d5'),[.58,j(1.34),j(.28)],.56,.168)
        }
      }
      return
    }
    case 'beef':case 'meat':case 'pork':case 'poultry':case 'organ':case 'intestine':
      carve(clay,kind,name,[x,Math.max(h,y-.036),z],j)
      return
    default:return false
  }
}

// Small cuts rest on the actual surface. Background spices are distributed
// in loose clusters rather than an identical circular pattern on every dish.
export function finishBowl(clay:Clay,bed:Bed,d:Dish,hot:boolean) {
  bed.update()
  const rand=sequence(d.name+' garnish'),j=(s:number)=>(rand()-.5)*2*s
  const full=/汤|熬|烩/.test(d.method)
  const luo=d.name==='柳州螺蛳粉'
  const red=hot||d.ingredients.some(q=>q.includes('椒')&&!q.includes('胡椒'))
  const cluster=rand()*tau
  for(let i=0;i<(red?98:87);i++){
    const angle=cluster+(i%5)*1.27+j(.49)
    const r=.08+Math.sqrt(rand())*.795
    const x=Math.cos(angle)*r, z=Math.sin(angle)*r
    const y=bed.at(x,z)
    if(y<-.022||y>.29)continue
    if(i%4===0||red&&i%5===1){
      const chili=!luo&&red&&i%4!==0
      const rad=(chili?.036:luo?.019:.023)+j(.006)
      scatterRing(clay,[x,y+rad*.28,z],chili,rad,j,chili)
    } else {
      const pepper=red&&i%3!==1
      clay.surface=pepper?'pepper':'leaf'
      const tint=pepper?(i%2?'#d72206':'#ef4b10'):(i%2?'#83c72f':'#398520')
      const s=(luo&&pepper?.009:.014)+rand()*.012
      clay.blob([x,y+s*.32,z],[s*1.26,s*.56,s*.75],tint,[j(.4),j(3),j(.4)])
    }
  }
  if(!red&&!full)return
  clay.surface='crumbs'
  for(let i=0;i<144;i++){
    const a=rand()*tau, r=Math.sqrt(rand())*.897
    const x=r*Math.cos(a),z=r*Math.sin(a),y=bed.at(x,z)
    if(y<-.02||y>.24)continue
    const seed=i%6===0,s=(seed?.012:.008)+j(.004)
    const tint=seed?'#ffe9a0':red?(i%3?'#bb2404':'#691407'):'#c18427'
    clay.blob([x,y+.002,z],[s,.004,s*.68],tint,[0,j(3.1),j(.6)])
  }
}
