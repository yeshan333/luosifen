import { CatmullRomCurve3, Color, Vector3 } from 'three/webgpu'
import { Clay, ink, sequence, tau, vec, type Paint, type V } from './ceramics.ts'
import { bound } from './layout.ts'
import type { Bed } from './relief.ts'
import type { Dish } from './atlas.ts'

type Section={width:number,depth:number}
type Finish=string|Paint
type SweepOptions=Section & {segments:number,loops?:boolean,twist?:number,phase?:number,hanging?:boolean,taper?:number,tail?:boolean}

// The cross section travels in the local normal plane of the strand. In
// particular a ribbon remains flat when it goes vertical over the chopsticks.
export function sweep(clay:Clay, path:V[], options:SweepOptions, color:Finish){
  const {segments,loops=false,twist=0,phase=0,hanging=false,width,depth,taper=0}=options
  const flat=width>depth*1.48
  const curve=new CatmullRomCurve3(path.map(vec),loops)
  const centers=Array.from({length:segments+1},(_,i)=>curve.getPoint(i/segments))
  const major:Vector3[]=[], minor:Vector3[]=[]
  const tangent=new Vector3(),side=new Vector3()
  for(let i=0;i<=segments;i++){
    const a=centers[i===0?(loops?segments-1:0):i-1]
    const b=centers[i===segments?(loops?1:segments):i+1]
    tangent.subVectors(b,a).normalize()
    if(i===0||!hanging) {
      if(hanging)side.set(1,0,0)
      else side.set(-tangent.z,0,tangent.x)
    }
    // Parallel transport avoids a sudden half-turn at an inflection.
    side.addScaledVector(tangent,-side.dot(tangent))
    if(side.lengthSq()<1e-8)side.set(0,0,1).cross(tangent)
    side.normalize()
    const u=i/segments
    const tilt=twist*(.66*Math.sin(phase+tau*2*u)+.34*Math.sin(3*phase+tau*3*u))
    const normal=side.clone().applyAxisAngle(tangent,tilt)
    // A drop passed through a sieve has one rounded head and one narrow tail.
    const s=options.tail ? .013+2.95*u**.41*(1-u)**1.48 :
      1+.029*Math.sin(u*tau*3+phase)-(taper?Math.pow(Math.abs(2*u-1),4)*taper:0)
    minor.push(normal.clone().cross(tangent).multiplyScalar(s*depth))
    major.push(normal.multiplyScalar(s*width))
  }
  const sides=flat?14:width<.012?8:10
  const edge=(n:number)=>Math.sign(n)*Math.abs(n)**(flat?.52:1)
  const section=Array.from({length:sides+1},(_,i)=>[edge(Math.cos(i*tau/sides)),edge(Math.sin(i*tau/sides))])
  clay.patch(segments,sides,(u,v)=>{
    const i=Math.round(u*segments)
    const c=centers[i],a=major[i],b=minor[i]
    const [w,h]=section[Math.round(v*sides)]
    const f=flat?w*w*.29*Math.sin(phase+u*tau*4)+h:h
    return [c.x+a.x*w+b.x*f,c.y+a.y*w+b.y*f,c.z+a.z*w+b.z*f]
  },color,loops,true)
  return centers
}

export function noodleType(d:Dish,flat:boolean) {
  const thin=d.family==='粉丝'||/粉丝汤|粉丝煲|细粉丝/.test(d.name)
  const starch=d.base!=='大米'&&!/小麦|荞麦|青稞|玉米/.test(d.base)
  const thick=/粗粉|新疆|粗米/.test(d.name)
  const wide=/宽粉|面皮|拉皮|酿皮|米干|醋粉/.test(d.name)
  const width=flat?(wide?.078:.052):thin?.0088:thick?.026:starch?.0176:.0161
  return {flat,thin,starch,thick,width,depth:flat?(starch?.009:.0074):width}
}

// Vertex ranges in Clay's merged mesh. Each longitudinal sample owns a
// cross-section and, occasionally, a bead of sauce that must travel with it.
export type Thread={
  first:number, rows:number, path:Vector3[], drops:{first:number,end:number,ring:number}[],
  back:number, front:number
}
export type Pickup={first:number, gripEnd:number, end:number, threads:Thread[]}
export const chopstick=(x:number,side:number):V=>
  [x,.91+x*.118-side*(x+.055)*.043,-.046-x*.17+side*(.048+.054*x)]

type Theme={soup:boolean,hot:boolean,rice:boolean,strand:string}
export function plateNoodles(clay:Clay,d:Dish,theme:Theme,flat:boolean,bed:Bed,lift=true,bind?:(rig:Pickup)=>void):V{
  const type=noodleType(d,flat)
  const {thin,starch,thick,width,depth}=type
  const random=sequence('noodles/'+d.name)
  const j=(s:number)=>(random()-.5)*2*s
  const {hot,soup}=theme
  const fried=d.method==='热炒'
  const base=ink(d.name==='岐山醋粉'?'#916548':starch?(thin?'#f8edcf':hot?'#edb46a':'#dfb982'):fried?'#ffd18d':theme.rice?(hot&&soup?'#fff0d3':'#fffbf1'):theme.strand)
  const sauce=ink(hot?(starch?'#aa2103':'#e45809'):soup?'#e3aa60':fried?'#9f3e12':'#c56a22')
  const material=starch?'glass':'rice'
  clay.surface=material
  // Oil darkens the turns closest to the liquid. Each strand gathers some
  // lengthwise streaks as well as a few loose spots of chili.
  const tint=(phase:number,amount:number):Paint=>{
    const tmp=new Color()
    return (_,y,__,u,v)=>{
      const stain=.5+.5*Math.sin(u*15+phase+1.6*Math.sin(17*u-2*phase)+.8*Math.cos(v*tau))
      const edge=.5+.5*Math.cos(tau*v+phase+1.9*Math.sin(8*u+phase))
      const atRim=bound((.123-y)*6,0,1)
      const oil=(.16+.42*stain+.42*edge)**2.12
      const wet=amount*(.093+.994*oil)+atRim*(soup?.83:.24)
      const coat=bound(wet,0,.98)
      tmp.copy(base).lerp(sauce,coat)
      tmp.g*=1-coat*(hot?.25:.14)
      tmp.b*=Math.max(.1,1-coat*(hot?1.63:.44))
      return tmp.multiplyScalar(1-atRim*.29)
    }
  }
  const absorb=starch?(hot?.88:.53):hot?.68:fried?.67:soup?.14:.34
  // Lower turns form a bed under the visible loops. The outer edge is
  // tucked down inside the wall, with sauce collecting underneath dry mixes.
  const layers=flat?9:thin?27:thick?12:soup?15:18
  const spacing=flat?.068:thin?.023:thick?.048:.033
  const height=soup?.061:.141
  const bedLayers=flat?7:thin?19:14
  for(let i=0;i<bedLayers;i++){
    const line:V[]=[]
    const r=.405+.056*(i%8)
    for(let k=0;k<14;k++){
      const a=k*tau/14+i
      const bend=r+.038*Math.sin(3*a+i*.17)
      line.push([bend*Math.cos(a),(soup?-.047:-.112)+(soup?.074:.184)*i/bedLayers+.054*Math.cos(a*3+i),bend*Math.sin(a)])
    }
    sweep(clay,line,{width:width*1.32,depth:depth*1.34,segments:38,loops:true,twist:.58,phase:i},tint(i,absorb+.24))
  }
  for(let i=0;i<layers;i++) {
    const line:V[]=[]
    const g=Math.floor(i/4), a0=g*2.399+i*.08
    const r0=(soup?.676:.783)-spacing*i
    for(let k=0;k<20;k++){
      const a=k*tau/20+a0
      const ripple=.071*Math.sin(3*a+.34*i)+.054*Math.cos(5*a+.65*g)+j(.009)
      const r=r0+ripple
      const x=Math.cos(a)*r+.086*Math.sin(g*1.47)
      const z=Math.sin(a)*r*.94+.091*Math.cos(g*1.63+.98)
      const drape=.044*Math.sin(4*a+.68*i)+.036*Math.sin(2*a-1.7*g)
      line.push([x,height-.138*r*r+drape+j(.009),z])
    }
    sweep(clay,line,{width,depth,segments:flat?76:66,loops:true,twist:flat?.96:.38,phase:i*.59},
      tint(i+2,absorb*(.46+random()*.82)))
  }

  // Loose loops curl away from the pickup, in staggered little groups.
  for(let group=0;group<3;group++){
    const n=flat?3:thin?9:thick?4:6
    const yaw=group*2.19+.318+random()*.21
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(let k=0;k<n;k++){
      const line:V[]=[]
      const a0=k*.27+group
      const offset=(k-(n-1)*.5)*spacing*.89
      const bend=height+group*.018-(soup?.034:.021)+random()*.029
      for(let m=0;m<=14;m++){
        const t=m/14
        const x=.29*Math.sin(5.25*t+a0*.38)+offset+.057*Math.cos(t*10+k*.39)
        const z=(t-.5)*1.39
        const y=bend+.025*Math.sin(t*8+k*.62)+.029*Math.sin(t*13+.92*group)-Math.pow(2*t-1,4)*.22
        line.push([x*c-z*s,y,z*c+x*s])
      }
      sweep(clay,line,{width,depth,segments:44,twist:flat?1.13:.39,phase:group*3+k*.32},
        tint(a0,absorb*(.37+random()*.65)))
    }
  }

  bed.update()
  if(!lift)return [0,.08,0]
  const first=clay.positions.length/3
  sticks(clay)
  const gripEnd=clay.positions.length/3, threads:Thread[]=[]
  clay.surface=material
  let anchor:V=[0,0,0]
  const n=flat?(width>.07?3:4):thin?17:thick?7:9
  const gap=flat?width*2.07:width*2.049
  const center=Math.floor(n*.48)
  for(let i=0;i<n;i++) {
    const k=i-(n-1)*.5
    const offset=k*gap+(!flat?(i<n*.28?-.023:i>n*.7?.014:0):k*.005)
    const x=offset-.024+j(width*.092)+(!flat?.004*Math.cos(i*1.7):0)
    const z=-.046-x*.17
    const space=.048+.054*x
    const y=.91+.118*x, saddle=.021+depth*.92+j(.002)
    const turn=Math.sin(i*1.63+.46)*(flat?.077:.054)
    const fall=-.055+.041*Math.sin(.84+i*.62)+offset*.18
    const swing=.072*Math.sin(i*.7+1.2)
    const y0=height+.074+random()*.037
    const edge=k/(n*.5)
    const wander=.051*Math.sin(i*1.7)
    const arc=.065+.105*(edge+1)*.5
    const line:V[]=[
      [-.32+.72*x,-.028,-.46],[-.2+x*.85,y0-.026,z-.337],
      [x-.067+turn,y0+.038,z-.17+wander],[x-.027+turn,.428,z-.13+wander],
      [x-.019+turn*.35,.72,z-space-saddle-.016+turn*.5],
      [x-.008,y-.068,z-space-saddle-.01],[x-.007,y,z-space-saddle],
      [x-.005,y+saddle*.77,z-space-saddle*.67],[x,y+saddle,z-space],
      [x+.002,y+saddle*.97,z+.002],[x+.003,y+saddle,z+space],
      [x+.005,y+saddle*.8,z+space+saddle*.68],[x+.005,y,z+space+saddle],
      [x+.006,y-.063,z+space+saddle+.012],[x+fall*.19+swing*.21,.706,z+space+.055+.65*turn],
      [x+fall*.54+swing*.53,.503,z+space+.083+turn],
      [x+fall,.299+j(.031),.126+turn+offset*.34],
      [x+fall-.021,y0+.032,.228+offset*.36+turn],
      [x+fall-.008,y0,.345+offset*.39+turn],
      [x+.031,y0-.021,.456+turn+offset*.27],
      [x+arc,y0-.063,.528+turn],
      [.283+.63*x,y0-.085,.514+offset*.06+turn],
      [.455+.49*x,.032,.393+offset*.39+turn],[.527,-.042,.244+offset*.25]
    ]
    if(i===0||i===n-1) {
      const dir=i===0?-1:1
      line[15][0]+=dir*.033
      line[16][0]+=dir*.078
      line[17][0]+=dir*.112
      line[18][0]+=dir*.133
      if(dir<0){
        line.splice(19,5,[-.308,y0-.019,.414],[-.228,y0-.044,.565],[-.035,y0-.084,.688],[.16,-.043,.713])
      }
    }
    if(k<0&&i>0){
      const away=Math.abs(edge)
      line[18]=[x+fall-.048,y0,.32+offset*.26+turn]
      line[19]=[x-.066,y0-.023,.465+turn*.57]
      line[20]=[x-.015,y0-.036,.561+away*.095+turn]
      line[21]=[.063+x*.41,y0-.058,.654+turn]
      line[22]=[.297,-.018,.639+turn]
    }
    // Let the lifted ends rest on the bed. Sample a short neighbourhood
    // along the curve so a pore between noodles cannot create a sharp kink.
    for(const t of [1,2,17,18,19,20,21]){
      const p=line[t]
      if(!p||p[1]<0)continue
      let h=bed.support(p[0],p[2])
      for(const dir of [-1,1]){
        const q=line[t+dir]
        h=Math.max(h,bed.support(.68*p[0]+.32*q[0],.68*p[2]+.32*q[2])-.018)
      }
      const land=(t===17||t===2)?.049:depth*.79
      p[1]=Math.max(h+land,p[1]*.49)
    }
    // Round strands collect in loose bunches instead of a straight curtain.
    // One strand doubles back over the handles in a slack loop. It has two
    // real points of contact on the wood, and both ends still enter the bowl.
    if(!flat){
      const curl=.038*Math.cos(i*.92+1.7)
      line[3][0]+=curl
      line[4][0]+=curl*.55
      line[14][0]+=.59*curl-.008
      line[15][0]+=curl
      line[15][2]+=.033*Math.sin(i*2.8)
      line[16][0]+=.7*curl
      if(i===n-1){
        const b=x+.081,top=.91+.118*b,side=.048+.054*b
        const near=-.046-b*.17+side+saddle,far=near-2*side-2*saddle
        line.splice(14,3,[x+.01,.748,near+.04],[x+.025,.669,near+.055],
          [b-.031,.632,near+.062],[b+.01,.67,near+.062],[b+.021,.789,near+.036],
          [b+.004,top-.054,near+.008],[b,top,near],[b,top+.77*saddle,near-.3*saddle],
          [b,top+saddle,near-saddle],[b,top+saddle,far+saddle],
          [b,top+.77*saddle,far+.3*saddle],[b,top,far],[b,top-.067,far-.008],
          [b-.008,.692,far-.023],[b-.043,.479,far-.024],[b-.081,.29,far+.006])
        // Continue down the back instead of cutting through the first fold.
        for(let m=30;m<line.length;m++){
          const p=line[m]
          p[0]=.39*p[0]-.008
          p[2]*=-.77
          if(p[1]>0)p[1]=bed.support(p[0],p[2])+(m===30?.052:depth*.83)
        }
      }
    }
    const coating=absorb*(.39+.71*random())
    const startVertex=clay.positions.length/3
    const ring=sweep(clay,line,{width,depth,segments:(line.length-1)*5,phase:i*.76,twist:flat?.38:.1,hanging:true},
      tint(i*2.4,coating))
    const thread:Thread={first:startVertex,path:ring,rows:(clay.positions.length/3-startVertex)/ring.length,
      drops:[],back:2*5,front:(!flat&&i===n-1?30:17)*5}
    threads.push(thread)
    if(i===center){
      const p=ring[74]
      anchor=[p.x,p.y,p.z+depth*.87]
    }
    if(hot||!soup){
      const start=67+Math.floor(random()*15)
      const count=(hot?6:2)+(i%3)
      clay.surface='oil'
      for(let k=0;k<count;k++){
        const t=start+Math.floor(random()*14)
        const p=ring[t], r=depth*(.15+.34*random())
        const at:V=[p.x+j(width*.4),p.y,p.z+depth*.84]
        const first=clay.positions.length/3
        clay.blob(at,[r*.86,r*(1.12+random()*.8),r*.6],hot?(k%4?'#ec5808':'#951903'):'#c66d14')
        thread.drops.push({ring:t,first,end:clay.positions.length/3})
      }
      if(hot && i%3!==1){
        const t=76+(i*7)%8,first=clay.positions.length/3
        const p=ring[t],r=Math.min(.009,depth*.51)
        clay.blob([p.x,p.y,p.z+depth*.86],[r,r*2.46,r],i%2?'#ba2d04':'#f76a05',[.1,0,.13],1)
        clay.blob([p.x-r*.19,p.y+r*.88,p.z+depth*.86+r*.91],[r*.26,r*.41,r*.21],'#ffe8af')
        thread.drops.push({ring:t,first,end:clay.positions.length/3})
      }
      clay.surface=material
    }
  }
  shadeThreads(clay,threads,depth)
  bind?.({first,gripEnd,threads,end:clay.positions.length/3})
  return anchor
}

// Above the food bed there is no height field to cast contact shadows.
// Estimate occlusion by the neighbouring tubes at the same section. Their
// mutual spacing at the grip stays fixed, so this shading travels with them.
function shadeThreads(clay:Clay,threads:Thread[],depth:number){
  const {normals,colors}=clay
  for(const a of threads)for(let k=a.back;k<=a.front;k++){
    const p=a.path[k]
    if(p.y<.21)continue
    let x=0,y=0,z=0,ambient=0
    for(const b of threads){
      if(b===a)continue
      const j=k<=65?k:b.front-(a.front-k)
      if(j<=b.back||j>b.front)continue
      const q=b.path[j]
      const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z
      const distance=Math.sqrt(dx*dx+dy*dy+dz*dz)
      const amount=Math.min(.48,depth*depth*1.93/(.00001+distance*distance))
      const scale=amount/Math.max(.001,distance)
      x+=dx*scale
      y+=dy*scale
      z+=dz*scale
      ambient+=amount
    }
    for(let r=0;r<a.rows;r++){
      const i=(a.first+r*a.path.length+k)*3
      const cover=(normals[i]*x+normals[i+1]*y+normals[i+2]*z)
      const shade=bound(.16*ambient+.54*cover,0,.44)
      colors[i]*=1-.83*shade
      colors[i+1]*=1-shade
      colors[i+2]*=1-1.21*shade
    }
  }
}

function sticks(clay:Clay) {
  clay.surface='wood'
  for(const side of [-1,1]){
    // The two straight shafts meet at the lifted bundle. Splay their
    // handles in height as well as depth so a low side view reads as a pair.
    const at=(x:number)=>chopstick(x,side)
    const sections=[[-.316,.016],[-.30,.018],[.08,.022],[.9,.03],[1.11,.034],[1.125,.034],[1.157,.034],
      [1.18,.034],[1.214,.035],[1.226,.035],[1.503,.038],[1.518,.034]]
    for(let i=1;i<sections.length;i++){
      const [x,r]=sections[i-1], [end,s]=sections[i]
      const gold=i===5||i===7||i===9
      const dark=i>=5
      const length=end-x
      const color=gold?'#f7c66c':dark?'#4d1c14':'#95512c'
      clay.patch(Math.ceil(3+length*15),16,(u,v)=>{
        const [px,py,pz]=at(x+length*u)
        const a=tau*v, radius=r+(s-r)*u
        return [px,py+radius*Math.cos(a),pz-radius*Math.sin(a)]
      },(_,__,___,u,v)=>ink(!dark&&Math.sin(67*v+1.8*Math.sin(u*7))>.75?'#a3592a':color),false,true)
    }
    clay.blob(at(-.316),[.013,.016,.016],'#7c3c1b')
    clay.blob(at(1.518),[.008,.034,.034],'#49170f',[0,.18,.12],1)
  }
}
