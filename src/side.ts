import { Group, Mesh, type BufferGeometry, type Material } from 'three/webgpu'
import { Clay, sequence, tau } from './ceramics.ts'

// The Rong'an photo shows a small soup bowl to the left of the noodles.
// Offsets are local to the main bowl. Both pieces rest on the same plane.
export const pair={
  mainX:.559,mainZ:-.269,
  x:-1.541,z:.838,size:.617
}

export function brothBowl(primary:Mesh,stock?:BufferGeometry,material?:Material){
  const side=new Group()
  side.add(new Mesh(primary.geometry,primary.material))
  if(stock)side.add(new Mesh(stock,material))
  side.scale.setScalar(pair.size)
  side.position.set(pair.x,-.719*(1-pair.size),pair.z)
  return side
}

export function scallionSoup(){
  const clay=new Clay(true,true)
  const rand=sequence('Rongan stock')
  clay.surface='broth'
  clay.lathe([[.936,-.046],[.922,-.029],[.89,-.025],[.81,-.024],[.65,-.024],[.39,-.024],[.001,-.024]],'#d1d4ac',91)
  for(let k=0;k<37;k++){
    const r=.812*Math.sqrt(rand()),a=tau*rand(),tilt=tau*rand()
    const x=r*Math.cos(a),z=r*Math.sin(a)
    if(k%4===0){
      clay.surface='oil'
      const s=.022+rand()*.045
      clay.blob([x,-.023,z],[s,.007,s],'#ffde84')
    }else{
      clay.surface='leaf'
      clay.chunk([x,-.017,z],[.037,.014,.045+rand()*.05],k%3?'#34843f':'#8baa39',[.13,tilt,.065],.27,.14)
    }
  }
  return clay.finish()
}
