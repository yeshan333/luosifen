import { Color } from 'three/webgpu'
import { Clay, ink, sequence, tau, type V } from './ceramics.ts'
import { sweep } from './strands.ts'
import type { Bed } from './relief.ts'
import type { Dish } from './atlas.ts'
import { bound } from './layout.ts'

type Mark=(name:string,point:V)=>void

// Two ways of dividing a set starch jelly produce very different profiles.
// Names are explicit here: a mention of noodles in the recipe is insufficient.
const shaved=new Set(['川北凉粉','成都旋子凉粉','老北京凉粉','浑源凉粉','藏式凉粉','应县凉粉','霍城凉粉','承德绿豆凉粉','织金荞凉粉',
  '腾冲擦粉','华池荞麦凉粉','天水捞捞','泉州石花膏'])
export const isShaved=(d:Dish)=>shaved.has(d.name)

export function jellyStrips(clay:Clay,bed:Bed,d:Dish,hot:boolean,mark:Mark){
  const rand=sequence(d.name+' shave')
  const j=(n:number)=>(rand()*2-1)*n
  const root=d.base==='马铃薯',buck=d.base.includes('荞')
  const pale=ink(root?'#f2e7cf':buck?'#e7c177':'#fffced')
  const sauce=ink(d.name==='泉州石花膏'?'#e7cc99':hot?'#e04a08':'#a35212')
  clay.surface='glass'
  const rows=6
  for(let layer=0;layer<rows;layer++){
    const angle=layer*1.52+.37+j(.21)
    const c=Math.cos(angle),s=Math.sin(angle)
    const n=layer===rows-1?6:8
    const z0=j(.133),span=.76-.037*layer
    for(let i=0;i<n;i++){
      const z=z0+.084*(i-(n-1)*.5)
      const phase=i*.27+layer
      const half=span-.36*z*z+j(.115)
      const path:V[]=[]
      for(let k=0;k<=12;k++){
        const t=k/6-1,u=t*half
        const v=z+.089*Math.sin(3.65*t+phase)+.057*Math.sin(5*t+layer)
        const x=u*c-v*s,w=u*s+v*c
        const y=.002+layer*.052+.024*Math.cos(4*t+phase)-.231*Math.abs(t)**3*(layer/rows)
        path.push([x,y,w])
      }
      const tmp=new Color()
      const width=d.name==='泉州石花膏'?.021+j(.004):.035+j(.006)
      const soak=rand()*.27
      sweep(clay,path,{width,depth:.022+j(.005),segments:26,twist:.54,phase,taper:.11},(_,y,__,u,v)=>{
        const stain=Math.max(0,Math.sin(21*u+phase+Math.cos(v*tau))-.61)
        const oil=bound((.14-y)*2.9+soak+stain**2*2.75,0,.84)
        return tmp.copy(pale).lerp(sauce,oil)
      })
    }
  }
  bed.update()
  mark(d.base,bed.anchor(0,-.03,.11))
  const oil=d.ingredients.find(e=>/辣椒油|红油/.test(e))
  if(hot){
    clay.surface='oil'
    let spot:V|undefined
    for(let i=0;i<134;i++){
      const a=rand()*tau, r=rand()**.68*.71
      const x=Math.cos(a)*r,z=Math.sin(a)*r,y=bed.at(x,z)
      if(y<.015)continue
      const radius=.009+rand()**2*.024
      clay.blob([x,y+.001,z],[radius,.005,radius*.82],i%4?'#c62704':'#f0770f',[0,a,0])
      if(!spot&&r>.22)spot=[x,y+.006,z]
    }
    if(spot&&oil)mark(oil,spot)
  }
}

export function shortNoodles(clay:Clay,d:Dish,sweet:boolean,hot:boolean){
  const rand=sequence(d.name+' short'),j=(n:number)=>(rand()*2-1)*n
  const yellow=d.name.includes('槐花')
  const filtered=d.name==='长安滤粉'
  const stir=d.method==='热炒',pointed=/粉虫|老鼠|银针/.test(d.name)
  const herb=d.name==='北海鸡屎藤籺',tail=/凉虾|凉粉鱼/.test(d.name)
  const count=yellow?141:tail?112:sweet?74:92
  clay.surface=yellow||d.base!=='大米'?'glass':'rice'
  for(let i=0;i<count;i++){
    const dist=.754*Math.sqrt((count-i-.5)/count)
    const a=i*2.4+j(.084),yaw=a*1.123+j(1.43)
    const x=dist*Math.cos(a),z=dist*Math.sin(a)
    const y=sweet?.009+.078*(1-dist)+j(.029):.064+.163*(1-dist)+j(.051)
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const length=(filtered?.211:tail?.116:.125)+(yellow?.039:tail?.068:.124)*rand()-.068*dist*dist
    const width=(tail?.057:herb?.046:filtered?.027:yellow?.023:pointed?.044:.032)+j(.004)
    const bend=j(filtered?.134:tail?.056:yellow?.052:.083)
    const flick=j(.047)
    const path:V[]=[]
    for(let k=-3;k<=3;k++){
      const f=k/3, u=length*f, v=bend*(1-f*f)+flick*Math.sin(f*3.8)
      path.push([x+c*u-s*v,y-.041*f*f+.012*Math.sin(f*2.6+a),z+c*v+s*u])
    }
    const tint=herb?['#525b2c','#607340','#435329']:d.base==='荞麦'?['#e4c88c','#cda572','#ddae67']:
      yellow?['#fcd554','#ffe998','#eeb635']:stir?['#ffd594','#efaf59','#ce7829']:
      hot?['#ffe9c3','#fff6dd','#fdbf68']:['#fff9eb','#fff3cf','#f7e5bf']
    sweep(clay,path,{width,depth:width*(filtered?1:.85),segments:filtered||tail?15:10,tail,taper:filtered?.42:pointed?.998:.82,phase:i},tint[i%3])
  }
}

// A spoon gathers one steamed sheet into folds in the serving bowl.
// The edges undulate separately from the pleats along the scraping direction.
export function scrapedSheet(clay:Clay,fine:boolean){
  const rand=sequence('Rongshui rice sheet')
  clay.surface='rice'
  for(let layer=0;layer<3;layer++){
    const angle=layer*1.994+.25
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let row=-2;row<=2;row++){
      const z=row*.286+(rand()-.5)*.04,phase=rand()*tau
      const length=Math.sqrt(.74-z*z)-.042*layer
      const width=.155+rand()*.026
      const folds=2.75+rand()*1.54
      const shape=(u:number,v:number):V=>{
        const t=u*2-1,w=v*2-1
        const wave=phase+u*tau*folds+w*.86+.37*Math.sin(t*7+v*3+phase)
        const x=t*length+.072*Math.sin(wave)+.031*Math.sin(v*7+phase)
        const y=.036+.065*layer+.075*Math.cos(wave)+.023*Math.sin(v*5+wave*.31)
          +.018*w*w-.078*layer*(x*x+z*z)+.013*Math.sin(u*37+v*5)
        const f=z+w*width*(.95+.134*Math.cos(2*wave))+.058*Math.sin(wave*.6)
        return [x*c-f*s,y,x*s+f*c]
      }
      clay.patch(fine?56:22,fine?9:4,shape,(_,y)=>ink(y<.034?'#d8924c':y<.106?'#ffdcab':'#fff7e7'))
      if(fine)for(const edge of [0,1]){
        const path=Array.from({length:39},(_,k)=>shape(k/38,edge))
        clay.rope(path,.007,(_,y)=>ink(y<.059?'#de9a58':'#fff3dc'),51,5)
      }
    }
  }
}

const fillingColor=(s:string)=>/菇|耳/.test(s)?'#573123':/虾/.test(s)?'#f48b6c':/头菜|菜脯|萝卜/.test(s)?'#b37621':
  /菜|豆|葱/.test(s)?'#6a972d':/油条/.test(s)?'#d68d2d':'#a3542e'

// Open spiral ends make the paper-thin wrapper and the filling visible even
// when a roll is turned away from an overhead camera.
export function rolls(clay:Clay,bed:Bed,d:Dish,fillings:string[],sauce:string|undefined,mark:Mark){
  const rand=sequence('rolls/'+d.name),j=(n:number)=>(rand()*2-1)*n
  const plain=!fillings.length
  const count=d.name.includes('肠粉')?4:5
  const gap=count===4?.319:.268
  const width=gap*.484
  const height=plain?.081:width*.756
  const rotation=.27+j(.11)
  const a=Math.cos(rotation),b=Math.sin(rotation)
  const cuts=d.name.includes('布拉')?1:3
  for(let col=0;col<count;col++)for(let row=0;row<cuts;row++){
    const id=row*count+col
    const dx=(col-(count-1)*.5)*gap
    const extent=Math.sqrt(.78*.78-dx*dx)
    const half=extent/cuts-.019
    const dz=(2*row-cuts+1)*extent/cuts
    const x=a*dx+b*dz+j(.008),z=a*dz-b*dx+j(.01)
    const yaw=rotation+j(.076),c=Math.cos(yaw),s=Math.sin(yaw)
    const radius=height+j(.009)
    const slope=(row===cuts-1?.084:.029)+j(.036)
    const cy=radius*.924+slope*half*.68
    const at=(u:number,v:number,t:number):V=>[x+u*c+t*s,cy+v+t*slope,z-u*s+t*c]
    const skin=plain?'#fff7d9':'#fff6dc'
    const phase=rand()*tau
    const start=clay.positions.length
    clay.surface='rice'
    clay.patch(16,28,(u,v)=>{
      const theta=v*tau
      const r=1+.027*Math.cos(5*theta+phase)+.037*Math.sin(11*u+phase+2*theta)
      const side=width*r*Math.cos(theta)
      const t=half*(u*2-1)+.01*Math.sin(3*theta+phase)+.07*side
      return at(side,r*radius*Math.sin(theta),t)
    },(_,__,___,u,v)=>ink(Math.sin(12*u+phase+4*Math.sin(v*tau))>.78?'#f8e9cd':skin),false,true)
    const seam:V[]=[]
    for(let i=0;i<=8;i++){
      const q=.48+.085*Math.sin(i*.7+phase)
      seam.push(at(width*Math.cos(q),radius*Math.sin(q),half*(i*.25-1)))
    }
    clay.rope(seam,.009,'#fffbea',14,6)
    if(id===(cuts-1)*count+Math.floor(count/2))mark(d.base,bed.anchor(start,x,z))
    for(const dir of [-1,1]){
      const end=dir*half
      const tint=plain?'#ead0a5':fillingColor(fillings[id%fillings.length])
      clay.blob(at(0,0,end),[width*.949,radius*.93,.021],tint,[-slope,yaw,0],1)
      const spiral:V[]=[]
      for(let k=0;k<=40;k++){
        const f=k/40,theta=f*2.83*Math.PI+.45
        const scale=1-(plain?.87:.36)*f
        spiral.push(at(width*Math.cos(theta)*scale,radius*Math.sin(theta)*scale,end+.012*dir))
      }
      clay.rope(spiral,.012,skin,36,7)
      if(plain)continue
      for(let k=0;k<12;k++){
        const chosen=fillings[(k+col+row)%fillings.length]
        const ang=2.4*k, r=.582*Math.sqrt(k/12)
        const u=Math.cos(ang)*r*width,h=Math.sin(ang)*r*radius
        const p=at(u,h,end+dir*(.022+j(.009)))
        const rad=.022+j(.007)
        clay.surface=/菜|豆/.test(chosen)?'leaf':'crumbs'
        const tint=k%6?fillingColor(chosen):'#e9bc84'
        if(/菜|豆|葱/.test(chosen))clay.chunk(p,[rad*.89,rad*.91,rad*.957],tint,[j(.6),yaw,j(1)],.59,.14)
        else clay.blob(p,[rad*1.27,rad*.8,rad*1.12],tint,[j(.6),yaw,j(1)])
        if(row===cuts-1&&dir>0&&col<fillings.length&&k===3)mark(chosen,at(u,h,end+dir*.04))
      }
    }
  }
  bed.update()
  if(sauce){
    const amber=sauce.includes('黄皮')
    const dark=amber?'#ae4910':sauce.includes('芝麻')?'#a36a2b':'#6a250d'
    const light=amber?'#e97f15':sauce.includes('芝麻')?'#d29b51':'#923211'
    clay.surface='oil'
    const start=clay.positions.length
    for(let row=-1;row<=1;row++){
      const path:V[]=[]
      for(let k=0;k<=44;k++){
        const u=(k/22-1)*.621,v=.31*row+.112*Math.sin(4.8*u+row)+.051*Math.cos(9*u+row*2)
        const x=a*u+b*v,z=a*v-b*u
        const y=bed.support(x,z)
        if(y>.03)path.push([x,y+.007,z])
      }
      if(path.length>3)sweep(clay,path,{width:.027+j(.007),depth:.009,segments:82,taper:.74,twist:.2},
        (_,__,___,u)=>ink(Math.sin(u*18+row)>.68?light:dark))
    }
    for(let k=0;k<55;k++){
      const x=j(.63),z=j(.49),y=bed.at(x,z)
      if(y<.024)continue
      const r=.008+rand()**3*.03
      clay.blob([x,y+.003,z],[r,.007,r*.83],k%3===0?dark:light)
    }
    mark(sauce,bed.anchor(start,.067,-.25))
  }
  if(!plain){
    for(let k=0;k<71;k++){
      const x=j(.605),z=j(.594),y=bed.at(x,z)
      if(y<.04)continue
      const r=.011+rand()*.012
      const selected=fillings[k%fillings.length]
      const tint=k%5===0?'#e7bd79':fillingColor(selected)
      clay.surface=/菜|豆/.test(selected)?'leaf':'crumbs'
      clay.blob([x,y+.004,z],[r,r*.62,r*1.34],tint,[j(.3),j(3),j(.36)])
    }
  }
}
