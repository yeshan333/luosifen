// Original repeating underglaze patterns. Only the checked-in WebP is used
// by builds. Run npm run vessels with librsvg and libwebp to redraw it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, renameSync } from 'node:fs'
import assert from 'node:assert/strict'
import designs from '../data/vessels.json' with {type:'json'}

const cycle=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const line=(d,stroke,width=3,fill='none',alpha=1)=>`<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" opacity="${alpha}"/>`
const fill=(d,c,alpha=1)=>line(d,'none',0,c,alpha)
const rect=(x,y,w,h,c,opacity=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity="${opacity}"/>`
const dot=(x,y,r,c,b='none',w=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${b}" stroke-width="${w}"/>`
const at=(x,y,body,r=0,k=1,v=k)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${k} ${v})">${body}</g>`
const band=(y,h,c,opacity=1)=>rect(-16,y,512,h,c,opacity)
const radial=(n,r,fn,angle=0)=>cycle(n,i=>at(0,0,at(0,-r,fn(i)),i*360/n+angle))
const grad=(id,stops,rad=false)=> {
  const name=rad?'radialGradient':'linearGradient'
  return `<${name} id="${id}" ${rad?'':'x1="0" y1="0" x2="0" y2="1"'}>`+
    stops.map(([offset,color,opacity=1])=>`<stop offset="${offset}%" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')+`</${name}>`
}

function draw({motif:m,palette,area},id){
  const [base,ink,red,gold,green]=palette.split(' ').map(c=>'#'+c)
  const tag=s=>s+id, paint=s=>'url(#'+tag(s)+')'
  const veil=paint('shade'),petal=paint('bud'),leaf=paint('leaf')
  const defs=grad(tag('shade'),[[0,'#fff',.32],[9,'#fff',0],[57,base,0],[86,ink,.16],[100,ink,.26]])+
    grad(tag('bud'),[[0,red],[52,red,.84],[100,gold,.8]])+
    grad(tag('leaf'),[[0,green,.72],[52,green],[100,ink]])+
    grad(tag('glow'),[[0,base],[67,gold],[100,red]],true)+
    grad(tag('pool'),[[0,red],[37,red,.92],[74,red,.48],[100,red,0]],true)+
    grad(tag('steel'),[[0,'#7b8084'],[6,'#f5ffff'],[14,'#8a8b8d'],[24,'#d2dce1'],[36,'#e4ecee'],[50,'#bac1c7'],[65,'#959da5'],[83,'#dcdbd3'],[95,'#686563'],[100,'#a3a6ad']])
  const thin=area==='北京'?gold:ink
  const blade=(x,y,r,k=1,c=leaf)=>at(x,y,
    fill('M0 1Q-21 -18 -6 -44Q-2 -54 0 -68C10 -45 22 -28 0 1Z',c)+
    line('M0 1Q4 -21 -1 -53',base,1.75,'none',.68)+
    line('M2 -18L-9 -35 M1 -29L9 -42',base,1,'none',.49),r,k)
  const sprig=(x,y,r,k=1)=>at(x,y,blade(-2,2,-55,.73)+blade(1,1,-9,.88)+blade(0,1,48,.65),r,k)
  const blossom=(x,y,k,r=0,n=5,c=petal)=>at(x,y,
    radial(n,0,i=>at(0,0,line('M0 1C-4 -8 -30 -15 -24 -37 Q-22 -51 -8 -46 Q0 -44 4 -51 C26 -56 29 -33 19 -20 Q9 -10 0 1Z',red,1.6,c)+
    line('M0 -3Q-4 -19 -15 -32M0 -4L1 -37M1 -6Q4 -22 14 -32',base,1.7,'none',.53),0,1,.95+i%3*.04))+
    radial(10,0,i=>line(`M0 0Q-6 -7 0 -${14+i%3*2}`,thin,1.5)+dot(0,-14-i%3*2,2.4,gold))+
    dot(0,0,6,ink)+dot(-1,-2,2.2,gold),r,k)
  const lotus=(x,y,k=1,c=petal)=>at(x,y,
    cycle(7,i=>at(0,0,line('M0 0C-13 -4 -20 -18 -13 -33 L0 -54 L13 -33 Q25 -14 0 0Z',thin,1.8,c)+
      line('M0 -2Q-8 -19 0 -42 Q4 -24 5 -17',base,1.5,'none',.65),(i-3)*24,1,1.1-Math.abs(i-3)*.075))+
    fill('M-36 -6Q0 22 36 -6Q14 -25 0 -11Q-18 -25 -36 -6',green)+
    cycle(9,i=>dot(i*7-28,Math.abs(i-4)*1.7-11,2.8,gold)),0,k)
  const wave=(y,c=green,step=120,a=13,w=3)=>line('M-120 '+y+cycle(720/step,()=>` q${step/4} ${-a} ${step/2} 0 t${step/2} 0`),c,w)
  const waves=(y,c=green)=>wave(y,c,120,17,5)+wave(y+8,c,120,17,2)+wave(y+14,c,120,17,2)
  const sun=(x,y,r)=>dot(x,y,r,gold)+dot(x,y,r-5,red)
  const tassel=(x,y)=>at(x,y,line('M0 0V23',red,3)+dot(0,10,5,gold)+fill('M0 17Q-8 24 -10 45Q0 41 10 45Q7 23 0 17',red)+line('M0 19V40',gold,2))
  const seal=(x,y)=>at(x,y,rect(-9,-11,18,22,'#aa3524')+line('M-5 -7H5V-2H-4V6H1V2H5V7',base,2))
  let body='',trim=band(9,11,ink)+band(23,2,ink)+band(30,4,ink)+band(181,4,ink)+band(191,2,ink)+band(211,8,ink)
  switch(m){
    case 'plum': {
      // A spare winter branch, round plum petals and thin gold stamens.
      body+=fill('M-16 142L52 125L122 91L159 88L239 104L337 93L403 118L496 142L480 149L399 126L330 103L238 114L155 96L120 103L59 136L-16 149Z',ink)+
        line('M25 134L75 83L151 58L190 61M128 100L170 119L208 160M238 106L277 71L316 67L339 43M367 108L402 82L453 62',ink,4)+
        line('M63 92L65 54 M116 69L133 42M257 85L241 57M396 88L403 54M357 110L321 148L282 151',ink,2.5)
      for(const [x,y,k] of [[67,84,.76],[151,61,.54],[138,114,1.13],[232,78,.69],[311,75,1.02],[362,124,.78],[431,72,.51]]){
        body+=at(x,y,radial(5,16,()=>dot(0,0,15,red))+radial(13,0,i=>
          line('M0 0L0 -14',gold,1.2)+dot(0,-14,2,gold),16)+dot(0,0,4,ink),x,k)
      }
      body+=cycle(7,i=>dot(40+i*65,44+i%2*83,4+i%3,red))+seal(445,142)
      trim=band(9,9,ink)+band(23,2,gold)+band(182,3,ink)+band(188,3,ink)+band(211,5,ink)
      break
    }
    case 'orchid': case 'sprig': case 'magnolia': {
      const mag=m==='magnolia'
      if(mag)body+=cycle(6,i=>at(i*80,35,line('M0 0V125H80 M0 48L40 8L80 48L40 88Z',green,3,'none',.4)))
      body+=fill('M-16 139Q75 130 130 105L201 90Q235 82 268 95Q342 135 395 126L496 136V142L397 136Q322 136 258 103L212 99L133 114Q43 152 -16 144Z',ink)+
        line('M32 138Q49 71 130 77M142 103Q134 72 175 56M283 106Q369 82 422 63M349 124Q398 103 460 117',ink,4)+
        sprig(38,119,-13,.87)+sprig(144,106,30,.81)+sprig(258,98,48,.9)+sprig(391,125,26,.91)+blade(77,131,-111,.61)+blade(170,102,150,.69)+blade(350,118,134,.8)
      if(!mag)body+=blossom(104,92,m==='sprig'?.6:.94,-19)+blossom(215,90,1.06,16)+blossom(363,94,.68,12)+blossom(440,111,.46,21)+blossom(307,126,.38,-6)
      else body+=cycle(4,i=>at(86+109*i,i%2?119:140,cycle(5,j=>at(0,0,line('M0 0Q-26 -20 0 -71Q22 -15 0 0Z',ink,1.7,red),j*25-50)),i%2?-14:15))
      body+=dot(164,58,8,red)+dot(411,65,7,red)+dot(424,60,4,gold)+waves(155,ink)
      if(m==='orchid')trim+=band(26,3,gold)+band(197,2,red)
      break
    }
    case 'lotus':
      body+=line('M-16 133C90 172 100 73 202 157Q275 181 328 115T496 133',green,4)+
        sprig(40,131,28,.84)+blade(160,123,56,.84)+blade(223,148,-27,.65)+sprig(427,135,21,.86)+
        lotus(109,121,1.21)+lotus(347,129,1.48)+lotus(237,103,.62)+
        at(284,103,fill('M-19 -3Q0 -17 21 -2L4 17Q-14 16 -19 -3',green)+cycle(5,i=>dot(i*6-12,-3-i%2*2,2.5,gold))+line('M1 14Q1 41 14 63',green,2),18)+waves(157)
      break
    case 'scroll': case 'canton':
      body+=cycle(2,i=>at(i*240,103,line('M0 0Q70 -82 120 0T240 0M0 0Q49 92 120 0T240 0',thin,4)+
        blade(10,5,51,.76)+blade(215,7,145,.7)+blade(42,-27,60,.41)+blade(184,-33,105,.56)+
        (m==='canton'?line('M63 26L26 -22Q120 -96 214 -22L177 26Q120 -8 63 26Z',gold,6,base):'')+
        blossom(120,0,1.03,0,8)+dot(0,0,8,gold)+dot(0,0,4,ink)))
      body+=cycle(2,i=>at(i*240+44,66,blossom(0,0,.33)))
      if(m==='canton'||area==='北京')trim+=band(12,6,gold)+band(29,6,gold)+band(179,6,gold)
      break
    case 'petal':
      body+=cycle(6,i=>at(i*80,179,line('M0 0C-8 -14 -45 -37 -37 -77Q-34 -100 0 -137Q34 -100 37 -77C45 -37 8 -14 0 0Z',green,4,petal)+
        line('M0 -9C26 -72 -11 -99 0 -119M-20 -49Q-40 -84 -4 -118',gold,4,'none',.7)+line('M-6 -49L-16 -90',green,2)))
      trim=band(10,8,ink,.6)+band(26,4,gold)+band(185,3,ink)+band(192,4,gold)+band(216,6,ink)
      break
    case 'bamboo': case 'clay': {
      const c=m==='clay'?red:ink
      for(const x of [116,337])body+=at(x,177,
        (m==='bamboo'?cycle(4,i=>at(0,-34*i,fill('M-6 0L-4 -29Q0 -27 6 -30L5 1Z',c)+line('M-7 -32H8',c,2))):
          cycle(6,i=>fill(`M0 0Q${15*i-36} -${31+11*i} ${i*40-94} -${72+i%3*24} Q${i*16-30} -${23+11*i} -6 0`,c,.87)))+
        line('M1 -45Q-36 -100 -119 -115M2 -82Q60 -85 94 -127',c,2.5)+
        cycle(9,j=>at((j<5?-1:1)*(22+(j%5)*14),-80-(j%5)*8,
          fill('M0 0Q15 -35 8 -59 Q30 -17 0 0',c,.74+(j%3)*.1),j%2?84+j*4:-103-j*5,.92))+
        (m==='clay'?blossom(60,-70,.45,-22):''),x===116?14:-9)
      body+=seal(236,138)
      if(m==='clay')trim=band(8,18,ink)+band(29,3,gold)+band(184,3,red)+band(192,9,ink)+band(213,8,ink)
      break
    }

    case 'brocade': case 'cross': case 'ball': case 'sun': {
      const weave=m==='brocade'||m==='cross'
      const cross=m==='cross',n=weave?3:2
      const ground=weave?ink:base
      if(weave){
        trim+=band(32,152,ground)
        trim+=band(10,13,red)+band(24,5,gold)+band(182,7,red)+band(192,6,gold)
      }
      const diamond=(r,c,w,f)=>line(`M0 -${r}L${r} 0L0 ${r}L-${r} 0Z`,c,w,f)
      const star=(c,d,field)=>radial(8,0,()=>line('M0 0L-12 -26L-5 -29L0 -45L6 -29L12 -26Z',d,2,c)+dot(0,-21,3,field))+dot(0,0,10,d)+dot(0,0,6,field)
      const flower=weave?
        diamond(70,red,9,red)+diamond(61,gold,4,ground)+diamond(54,cross?red:green,6)+
        (cross?cycle(5,i=>at(-28+14*i,0,cycle(5,j=>at(0,-28+14*j,line('M-5 -5L5 5M-5 5L5 -5',i===2||j===2?gold:(i+j)%2?red:green,4))))):star(red,gold,ground)):
        m==='sun'?dot(0,0,68,green,gold,5)+dot(0,0,60,'none',red,3)+radial(28,53,()=>dot(0,0,3,red))+
        radial(12,0,()=>fill('M-6 -14L0 -48L6 -14Z',ink))+dot(0,0,19,ink)+dot(0,0,11,red)+dot(0,0,6,gold):
        dot(0,0,57,red,ink,4)+radial(12,0,i=>line('M0 0L-14 -49Q0 -61 14 -49Z',gold,2,i%2?red:green)+dot(0,-40,4,base))+
        dot(0,0,27,base,gold,2)+blossom(0,0,.43)+tassel(0,48)
      body+=cycle(n,i=>at((i+.5)*480/n,106,flower,0,weave?1:1,weave?.84:.9)+
        at(i*480/n,104,diamond(weave?28:36,weave?gold:ink,4,weave?red:green)+diamond(17,weave?base:gold,4)+dot(0,0,7,gold)))
      if(weave){
        body+=cycle(2,j=>at(0,j?169:43,cycle(30,i=>at(i*16,0,diamond(6,i%2?red:gold,2,i%2?red:gold)))+
          cycle(3,i=>at(i*160,j?-15:15,diamond(16,green,5)+dot(0,0,6,gold)))))
        body+=cycle(35,i=>band(35+4*i,1,base,.11))+cycle(120,i=>rect(i*4,32,1,152,base,.12))
      }else body+=cycle(4,i=>at(i*120,40,radial(5,12,()=>dot(0,0,4,gold))))
      break
    }
    case 'huashan':
      body+=cycle(6,i=>at(40+i*80,101,
        dot(0,-35,10,red)+fill('M-12 -22Q0 -27 12 -22L16 18L-16 17Z',red)+
        line('M-26 -39L-25 -11L0 -22L24 -10L25 -39 M-27 39L-24 13L0 10L26 13L25 39',red,8)+
        (i%2?dot(0,-58,6,red):dot(0,-58,7,'none',ink,3)),i%2?-7:4,.97,i%2?.8:1))+waves(158,ink)
      break
    case 'ikat':
      body+=cycle(60,i=>{
        const a=i%20,offset=(i*23)%11-5,dist=Math.min(a,20-a)*7
        return at(i*8,offset,cycle(2,j=>at(0,j?208:0,
          rect(0,28,8.2,33+dist*.4,green)+rect(0,30+dist*.4,8.2,17,ink)+
          rect(0,38+dist,8.2,24,red)+rect(0,53+dist,8.2,9,gold)+rect(0,71+dist,8.2,20,ink),0,1,j?-1:1))+
          rect(0,85+dist*.28,8.2,Math.max(0,40-dist*.56),a%2?red:gold))
      })
      break
    case 'step': case 'tile':
      body+=cycle(4,i=>at(i*120,44,
        line('M0 0H120V120H0Z',ink,5,base)+
        (m==='step'?at(60,60,radial(4,0,()=>line('M0 0V-48H41V-15H19V-29H28',ink,9))+dot(0,0,12,green,gold,3)):
        at(60,60,radial(4,0,()=>line('M0 0Q-37 -25 0 -59Q37 -25 0 0Z',ink,3,leaf)+line('M0 0V-43',base,3))+radial(4,50,()=>dot(0,0,14,red,ink,3),45)+dot(0,0,12,gold,ink,3))+
        at(0,0,radial(4,11,()=>dot(0,0,7,gold,ink,2),45)))))
      if(m==='step')trim+=band(12,16,green)+band(16,8,gold)+band(190,7,gold)
      break
    case 'spiral':
      body+=cycle(4,i=>at(60+120*i,106,cycle(3,k=>line(
        cycle(68,j=>{const t=j*.132+k*2*Math.PI/3,r=4+.87*j
          return (j?'L':'M')+(Math.cos(t)*r).toFixed(2)+' '+(Math.sin(t)*r).toFixed(2)}),ink,6))+dot(0,0,7,ink)+
        radial(12,57,()=>dot(0,0,2,red)),i%2?60:0))
      break
    case 'blue':
      trim=band(6,30,ink)+band(41,5,ink)+band(54,3,red)+band(211,3,ink)
      break
    case 'jun':
      trim=band(6,12,ink,.67)+band(18,4,gold,.56)+band(201,27,ink,.47)
      body+=at(184,90,dot(0,0,121,paint('pool')),14,1.57,.75)+at(305,119,dot(0,0,56,paint('pool')),-13,1.75,.74)+
        at(380,84,dot(0,0,30,paint('pool')))+'<g opacity=".24">'+cycle(163,i=>dot(15+((i*43)%450),33+(i*37)%176,1+i%3,i%3?green:gold))+'</g>'
      break
    case 'wood':
      body+=cycle(37,i=>line('M-16 '+(23+i*5)+'q38 13 104 0 t125 1 q135 -26 210 1t95 -1',i%4?ink:gold,1+i%4,'none',.29))
      for(const x of [105,378])body+=at(x,x===105?89:148,cycle(8,i=>dot(0,0,33-i*4,i===0?base:'none',i%2?red:ink,1.3)),-6,2.34,.76)
      trim+=band(12,5,gold)+band(25,7,green)+band(200,9,green)
      break

    case 'karst': case 'bridge': case 'ridge': case 'silver': case 'lake': case 'dune':{
      const steel=m==='silver',dune=m==='dune',lake=m==='lake'
      const karst='M-16 141L-16 119Q20 119 34 91C55 35 84 43 93 89Q106 122 116 80C131 22 152 24 170 67Q202 141 244 101C280 78 297 109 318 69Q342 21 364 60L389 98Q424 66 444 100L496 119V141Z'
      if(steel){
        trim=rect(-16,0,512,256,paint('steel'))+band(22,3,ink,.62)+band(38,3,gold)+band(48,2,ink,.57)+band(173,3,green)+band(185,5,gold)
        body+=at(0,42,fill(karst,ink,.29),0,1,.68)+at(0,50,line(karst,ink,3,'none',.62),0,1,.65)+wave(151,green,120,10,2)
        break
      }
      body+=sun(290,69,24)
      if(lake){
        body+=fill('M-16 133V92L32 68L63 77L120 32L153 49L204 114L257 67L317 97L377 41L420 79L442 68L496 92V133Z',ink)+fill('M64 77L120 32L153 49L172 73L127 57L139 98L103 63L91 85L91 70Z M346 70L377 41L420 79L389 64L373 73L365 61Z',base)
      }else if(dune)body+=wave(75,red,240,49,32)+wave(111,gold,240,38,39)
      else body+=fill(karst,green,.63)+at(0,30,fill(karst,ink,.89),0,-1,.8).replace('translate(0 ','translate(480 ')
      body+=band(131,42,lake||dune?red:base)+wave(139,lake?base:dune?green:ink,120,10,dune?18:3)+wave(149,lake?base:green,120,9)
      if(lake)body+=wave(165,gold,120,10,16)
      if(m==='ridge'||m==='bridge'){
        const c=m==='bridge'?ink:red
        body+=line('M101 148Q240 13 379 148',c,14)+line('M24 94H456',c,8)+cycle(13,i=>line(`M${108+i*22} 94V${83+(i-6)**2*1.5}`,c,4))
        if(m==='bridge'&&area==='安徽'){
          body+=cycle(5,i=>at(54+i*91,142,rect(-42,-61,84,61,base)+
            fill('M-49 -62H-33V-75H-19V-86H-25V-91H25V-86H19V-75H33V-62H49V-56H-49Z',ink)+
            rect(-11,-29,22,29,ink)+rect(-33,-47,14,14,ink)+rect(18,-47,14,14,ink),0,.99,[.83,1.17,.93,1.09,.78][i]))
          body+=wave(153,ink,120,6,2)+seal(426,158)
        }else if(m==='bridge')body+=cycle(2,i=>at(55+i*370,117,rect(-34,-37,68,53,base)+
          fill('M-48 -45Q-26 -37 -10 -63H11Q33 -34 48 -45L39 -28H-40Z',ink)+rect(-9,-19,18,33,ink)))
      }else if(m==='karst')body+=at(162,141,fill('M-50 -3Q0 2 50 -3L38 8H-38Z',ink)+fill('M-3 -44V-6H-37Z',red)+line('M0 -49V1',ink,2))
      if(!lake&&!dune)body+=seal(416,148)
      break
    }
    case 'pine': case 'birch': {
      if(m==='pine')trim+=band(35,142,ink,.51)
      body+=sun(312,78,21)+wave(155,base,240,32,33)
      for(const x of [15,61,144,187,238,375,435])body+=at(x,170,
        fill('M-10 0L-3 -128L6 -132L7 0Z',red)+cycle(10,i=>line(`M-9 -${3+i*12}l${(i*7)%9+5} -3`,ink,3))+
        cycle(6,i=>at(0,-57-i*11,line('M0 0Q-20 0 -44 -26M-20 -6L-22 -26M-29 -12L-48 -16',red,4),0,i%2?-1:1,1)),x%8-3)
      break
    }
    case 'arcade':
      body+=band(42,9,ink)+band(56,3,red)+cycle(6,i=>at(i*80,65,rect(0,0,80,85,gold)+rect(9,0,63,18,green)+
        cycle(4,j=>line('M'+(15+15*j)+' 0V16',base,4))+line('M8 87V59A32 32 0 0 1 72 59V87',ink,4,red)+
        line('M17 86V59A23 23 0 0 1 63 59V86',base,2)+rect(-4,21,9,66,ink)))+waves(159)
      break
    case 'net': case 'palm': case 'shell': case 'fish': {
      body+=waves(155)+wave(141,ink,120,15,3)
      if(m==='shell'){
        body+=cycle(3,i=>at(80+i*160,132,cycle(9,j=>at(0,0,line('M0 0Q-23 -92 0 -85Q23 -92 0 0Z',ink,2,j%2?green:base),j*17-68))+
          dot(0,-16,24,paint('glow'),gold,3)+dot(-8,-25,5,base)))
      }else if(m==='fish'){
        body+=cycle(2,i=>at(109+245*i,98,line('M-73 1Q-43 -62 53 0Q-39 64 -73 1Z',ink,3,petal)+
          fill('M36 0Q63 0 87 -28Q93 -18 72 0Q92 17 87 32Q62 0 36 0',red)+dot(-50,-3,6,ink,base,2)+
          line('M-31 -24Q-14 1 -31 22 M-29 -25Q3 -56 30 -10M-10 12Q1 17 21 35Q-12 38 -21 24',ink,3,gold)+
          cycle(4,j=>at(-15+j*13,0,line('M0 -12Q16 0 0 12',base,2))),i?-9:8))
        if(area==='天津')body+=lotus(232,133,.97)
      }else{
        body+=sun(240,98,37)
        body+=cycle(2,i=>at(i?443:37,147,m==='palm'?
          line('M0 0Q5 -69 47 -78',ink,9)+cycle(7,k=>at(43,-77,fill('M0 0Q49 -52 94 -16Q38 -27 0 0',green),k*37-92,.92)):
          line('M0 0L40 -87M43 -98L149 -20M14 -55Q52 -42 148 -22L44 -96Z',ink,4,'none')+
          cycle(10,j=>line(`M${44+10*j} ${-94+j*7}L${17+13*j} ${-56+j*3}`,red,2)),0,i?-1:1,1))
      }
      break
    }

    case 'butterfly':
      body+=cycle(2,i=>at(120+i*240,102,line('M0 30V-16',ink,9)+cycle(2,j=>at(0,0,
        line('M6 0Q63 -84 94 -46Q113 -12 41 4Q98 44 38 58Q13 57 6 0',ink,4,green)+
        line('M2 -15Q11 -53 34 -46M10 0Q40 27 78 -40Q38 -30 14 0M8 5Q42 53 58 35L22 11',base,4)+
        dot(32,-45,5,gold)+dot(59,-23,8,ink)+dot(41,34,6,ink),0,j?-1:1,1))))
      body+=cycle(35,i=>line(`M${i*14} 34l-14 54 5 13 -23 73`,base,1.5,'none',.38))
      break
    case 'rooster':
      body+=cycle(2,i=>at(i*240+106,109,cycle(4,j=>at(28,-4,fill('M0 18Q29 -75 81 -23Q39 -43 8 29',ink),j*19-36))+
        line('M-9 20V51H-26M13 17L31 48H11',ink,4)+fill('M-67 -26L-44 -37L-19 -24Q16 7 50 -15Q55 37 3 37Q-49 36 -46 -22Z',ink)+
        fill('M-55 -24Q-57 -64 -47 -55Q-39 -81 -32 -53Q-19 -68 -16 -50Q-8 -42 -23 -34L-10 16L-30 -3L-32 10L-45 -18L-52 0Z',red)+
        dot(-43,-33,4,ink,base,2)+fill('M-15 9Q-2 -21 43 4Q19 2 3 23Z',green)+
        sprig(-84,49,-13,.82)+blossom(-78,3,.39)))
      break
    default: throw new Error(m)
  }
  // Carry over the parts of a motif which cross the join. Keep the
  // background stripes outside of this group so they cannot cover the art.
  const loop=`<g id="p${id}">${body}</g><use xlink:href="#p${id}" x="-480"/><use xlink:href="#p${id}" x="480"/>`
  return `<defs>${defs}</defs><svg x="${(id%6)*512}" y="${Math.floor(id/6)*256}" width="512" height="256" viewBox="-16 0 512 256" overflow="hidden">`+
    rect(-16,0,512,256,base)+trim+loop+rect(-16,0,512,233,veil)+band(236,20,base)+'</svg>'
}

assert.equal(designs.length,48)
const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="3072" height="2048" viewBox="0 0 3072 2048" stroke-linecap="round" stroke-linejoin="round">${designs.map(draw).join('')}</svg>`
mkdirSync('.artifacts',{recursive:true})
writeFileSync('.artifacts/vessels.svg',svg)
execFileSync('rsvg-convert',['--zoom=2','.artifacts/vessels.svg','-o','.artifacts/vessels.png'])
execFileSync('cwebp',['-quiet','-sharp_yuv','-resize','3072','2048','-q','95','-m','6','.artifacts/vessels.png','-o','.artifacts/vessels.webp'])
renameSync('.artifacts/vessels.webp','assets/vessels.webp')
console.log('已绘制 '+designs.length+' 款环绕纹样')
