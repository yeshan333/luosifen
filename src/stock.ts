import { Clay, ink, sequence, tau } from './ceramics.ts'

// Small pools of oil coalesce in the eddies by the wall. Use a shallow
// domed surface, with a lighter line of reflected sky on one edge. Each
// pool and its much smaller satellites are inside the wet radius.
export function stockOil(clay:Clay,name:string,red:boolean){
  const rand=sequence(name+' oil')
  const tones=red?['#dc4705','#eb6908','#b92704','#f98e0e','#fcac22']:['#f3c65d','#f8dc8e','#d6912d','#e5ab3d','#ffe19a']
  const light=red?'#ffe7a5':'#fff5cb'
  clay.surface='oil'
  for(let i=0;i<94;i++){
    const angle=rand()*tau
    const dist=.893*(i%3?Math.sqrt(rand()):.83+.17*rand())
    const x=dist*Math.cos(angle),z=dist*Math.sin(angle)
    const r=.015+.057*rand()**2
    const phase=rand()*tau
    const tone=tones[i%tones.length]
    if(dist+1.3*r<.936){
      const levels=[[.015,.15],[.71,.14],[.93,.105],[1,-.04]]
      clay.patch(19,levels.length-1,(u,v)=>{
        const a=u*tau,[width,h]=levels[Math.round(v*(levels.length-1))]
        const s=width*r*(1+.127*Math.sin(3*a+phase)+.076*Math.cos(5*a+phase))
        return [x+Math.cos(a)*s,.027+h*r,z+Math.sin(a)*s*.81]
      },(_,__,___,u,v)=>{
        const glint=Math.cos(tau*u+phase*.46+1.06)
        return ink(v>.5&&v<.9&&glint>.81?light:v>.87?tones[(i+2)%3]:tone)
      },true)
    }
    for(let k=0;k<6;k++){
      const a=phase+.43*k+rand(),d=r*(1+rand()*.86)
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d
      const s=.003+.013*rand()**3
      if(px*px+pz*pz>.917**2)continue
      const height=.027+.001*rand()
      clay.blob([px,height,pz],[s,.0017+s*.34,s],k===2?tones[4]:tone)
      if(s>.008)clay.blob([px-s*.29,height+s*.38,pz+s*.29],[s*.37,.0019,s*.29],light)
    }
  }
}
