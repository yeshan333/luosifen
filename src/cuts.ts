import { Clay, ink, tau, type V } from './ceramics.ts'

type Cut='beef'|'meat'|'pork'|'poultry'|'organ'|'intestine'
type Jitter=(s:number)=>number

// Thin cuts overlap like a fan. Each cut has its own outline, marbling and
// raised back edge. The face and brown edge meet along the same perimeter.
export function carve(clay:Clay,kind:Cut,name:string,[x,y,z]:V,j:Jitter){
  const angle=Math.atan2(z,x)
  if(kind==='intestine'){
    clay.surface='dough'
    for(let i=0;i<8;i++){
      const a=i*tau/8,r=.106+j(.056)
      const cx=x+r*Math.cos(a),cz=z+r*Math.sin(a)
      const arc:V[]=[]
      for(let k=0;k<10;k++){
        const u=a+k*.503
        arc.push([cx+.081*Math.cos(u),y+.054+j(.016),cz+.076*Math.sin(u)])
      }
      clay.rope(arc,.029,'#efa678',25,8)
    }
    return
  }
  if(/肉丝|鸡丝|鱼丝|肉条/.test(name)){
    clay.surface='beef'
    for(let i=0;i<25;i++){
      const a=angle+j(.69),r=.159+j(.061),dx=j(.121),dz=j(.133),h=y+.004*i
      const body:V[]=[]
      for(let k=-3;k<=3;k++){
        const f=k/3
        body.push([x+dx+r*f*Math.cos(a),h+.018*Math.cos(k)+j(.012),z+dz+r*f*Math.sin(a)+.021*Math.sin(i+k)])
      }
      clay.rope(body,.016+j(.003),/鸡/.test(name)?'#ffdf9f':i%3?'#d38556':'#af552c',14,6)
    }
    return
  }
  if(/脚|蹄/.test(name)){
    clay.surface='crust'
    const a=angle-.32
    const at=(u:number,h:number,w:number):V=>[x+u*Math.cos(a)-w*Math.sin(a),y+h,z+u*Math.sin(a)+w*Math.cos(a)]
    for(let i=-1;i<=1;i+=2){
      clay.chunk(at(.061,.094,.119*i),[.239,.152,.135],(u,v)=>ink(u<-.47||v<-.5?'#7e2a0f':'#c96822'),[.04,-a,j(.24)],.65,.059)
    }
    clay.chunk(at(-.137,.108,0),[.174,.195,.228],(_,v)=>ink(v>.28?'#d26921':'#8a300f'),[0,-a,-.25],.57,.054)
    clay.surface='dough'
    clay.blob(at(-.203,.262,0),[.107,.046,.115],'#e3ba81',[0,-a,.36],1)
    clay.blob(at(-.212,.3,0),[.073,.021,.074],'#8b3d17',[0,-a,.36],1)
    return
  }
  const pork=kind==='pork', belly=pork&&!name.includes('叉烧')
  const beef=kind==='beef', bird=kind==='poultry', liver=kind==='organ'
  const count=belly?4:liver?4:6
  const outside=beef?'#5a1b09':pork?'#822105':bird?'#954319':liver?'#61261d':'#943319'
  const pale=beef?'#d8905e':bird?'#fbd6a1':liver?'#9b533d':'#edad79'
  const dark=liver?'#6e3526':beef?'#83391e':bird?'#eeac60':pork?'#bb5030':'#c3714b'
  for(let i=0;i<count;i++){
    const f=i-(count-1)*.5
    const yaw=(belly?.27:angle)+.086*f+j(.054)
    const spread=belly?.118:.079
    const a=belly?.21:angle
    const px=x-Math.sin(a)*f*spread,pz=z+Math.cos(a)*f*spread
    const cy=y+(belly?.076:.049)-f*(belly?.021:.016)+j(.007)
    const len=(belly?.179:.198)+j(.021),wid=(belly?.068:.131)+j(.012)
    const height=belly?.061:.029
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const pitch=belly?-.42:.47
    const at=(u:number,h:number,v:number):V=>{
      const dx=u*len, dz=v*wid
      const w=dz*Math.cos(pitch)+h*Math.sin(pitch)
      const base=cy+.009*Math.cos(u*4.77+i)+.009*Math.sin(3*v+i)-.013*u*u
      return [px+dx*c-w*s,base+h*Math.cos(pitch)-dz*Math.sin(pitch),pz+dx*s+w*c]
    }
    if(belly){
      // Cross-cut layers of crackling, fat and lean meat.
      const levels=[[-1.17,-.733,'#8b310d'],[-.733,-.27,'#bc5b31'],[-.27,.07,'#ffe1a1'],[.07,.51,'#bd643c'],[.51,.806,'#ffdfa3'],[.806,1.249,'#cc6214']] as const
      for(const [lo,hi,tint] of levels){
        const skin=hi>1
        clay.surface=skin?'crust':'beef'
        const pt=(u:number,v:number):V=>{
          const q=2*u-1,r=v*tau
          const edge=Math.sign(Math.sin(r))*Math.abs(Math.sin(r))**.27
          const face=Math.sign(Math.cos(r))*Math.abs(Math.cos(r))**.32
          const end=Math.abs(q)**15
          const h=lo+(hi-lo)*(.5+.5*edge*(1-.82*end))
          const ripple=.09*Math.sin(4*q+i)+.069*Math.sin(11*q-i)
          const crust=skin?.126*Math.sin(q*39+3*r+i)*Math.sin(13*r+7*q):0
          return at(q*(1-.02*Math.sin(r)),height*(h+ripple+crust*.62),face*(1-.5*end)+.051*Math.sin(5*q+i))
        }
        clay.patch(32,15,pt,(_,__,___,u,v)=>ink(u<.041||u>.966?outside:skin&&Math.sin(u*91+i*5-v*36)>.54?'#f09a28':tint),false,true)
        if(skin)for(let k=0;k<39;k++){
          const p=pt(.5+j(.445),.25+j(.17))
          const r=.008+j(.004)
          clay.blob(p,[r*1.17,r*.92,r],k%5===0?'#a1400a':k%3?'#ea821b':'#f7a844',[0,j(3),0])
        }
      }
      for(const dir of [-1,1]){
        clay.surface='crust'
        clay.blob(at(dir*.96,0,0),[.016,height*1.2,wid*.94],'#8f3918',[pitch,-yaw,.01],1)
      }
      continue
    }
    clay.surface='beef'
    const pt=(u:number,v:number):V=>{
      const du=2*u-1, dv=1-2*v
      const w=du*Math.sqrt(1-.46*dv*dv), b=dv*Math.sqrt(1-.46*du*du)
      const r=w*w+b*b
      const fold=Math.sin(w*11+i)*Math.sin(7*b+5*w)*.08
      const jitter=1+.053*Math.sin(7*w+5*b+i)+.027*Math.sin(w*22-6*b-i)
      const h=height*(1-.61*r+fold)+.007*Math.cos(6*w+3*b+i)
      return at(w*jitter,h,b*jitter)
    }
    const streak=(u:number)=>.48+.156*Math.sin(u*6+2*i)+.041*Math.sin(u*21+i)
    clay.patch(32,21,pt,(_,__,___,u,v)=>{
      const edge=Math.min(u,1-u,v,1-v)
      if(edge<.055)return ink(outside)
      const grain=Math.sin(u*15+v*19+i)+Math.sin(v*65+3*Math.cos(u*5+6*v)+i)
      return ink((beef&&Math.abs(v-streak(u))<.032||grain>1.42)?pale:grain<-.98?outside:dark)
    })
    // A narrow darker cooked rim bends down underneath the exposed face.
    for(const flip of [0,1]){
      const wall=(u:number,v:number,side:boolean):V=>{
        const [qx,qy,qz]=side?pt(flip,u):pt(u,flip)
        return [qx+(px-qx)*.2*v*v,qy-height*1.69*v,qz+(pz-qz)*.19*v*v]
      }
      clay.patch(28,4,(u,v)=>wall(u,v,false),outside)
      clay.patch(19,4,(u,v)=>wall(u,v,true),outside)
    }
    clay.blob(at(0,-height*.6,0),[len*.965,height*.77,wid*.89],outside,[pitch,-yaw,0],1)
    if(beef){
      const seam=Array.from({length:18},(_,n)=>{
        const u=.091+.76*n/17
        return pt(u,streak(u))
      })
      clay.rope(seam,.0029,'#e1a26b',22,5)
    }
  }
}
