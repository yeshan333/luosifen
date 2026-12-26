// Draw X / Open Graph artwork offline from the same 3D recipes as the atlas.
// All three languages use the same camera, mesh, lighting and bowl.
import {
  Box3, DirectionalLight, Group, HemisphereLight, Mesh, OrthographicCamera,
  Scene, SRGBColorSpace, TextureLoader, WebGPURenderer
} from 'three/webgpu'
import { byName } from '../src/atlas.ts'
import { glazes } from '../src/ceramics.ts'
import { makeFood } from '../src/food.ts'
import { brothBowl, scallionSoup } from '../src/side.ts'
import { finishFor, porcelainBody } from '../src/turning.ts'
import { servingFor } from '../src/vessels.ts'

type Labels={title:string,subtitle:string,location:string,caption:string,brand:string,en:boolean}
const picture=async(source:string)=>{
  const img=new Image()
  img.src=source
  await img.decode()
  return img
}

export async function studio(assets:Record<string,string>) {
  const [landscape,stamp,font,map]=await Promise.all([
    picture(assets.landscape),picture(assets.stamp),new FontFace('Atlas','url('+assets.font+')').load(),
    new TextureLoader().loadAsync(assets.vessels)
  ])
  document.fonts.add(font)
  map.colorSpace=SRGBColorSpace
  const coatings=glazes(map)
  const renderer=new WebGPURenderer({antialias:true,alpha:true,forceWebGL:true})
  renderer.setSize(840,660)
  await renderer.init()
  const scene=new Scene()
  const camera=new OrthographicCamera(-1.4,1.4,1.1,-1.1,.1,45)
  camera.position.z=24
  const key=new DirectionalLight('#fff3e4',1.74)
  key.position.set(-4,7,4)
  const fill=new DirectionalLight('#dbeaff',.94)
  fill.position.set(4,1,2)
  const rim=new DirectionalLight('#fff5df',1.05)
  rim.position.set(4,4,-3)
  scene.add(key,fill,rim,new HemisphereLight('#fffcf3','#e9d7cc',1.55))

  const canvas=document.createElement('canvas')
  canvas.width=1200
  canvas.height=630
  const ctx=canvas.getContext('2d')!
  const sans='system-ui,"PingFang SC","Noto Sans CJK SC",sans-serif'
  const script='Atlas,"Kaiti SC","Songti SC","Noto Serif CJK SC",serif'
  const latin='Georgia,"Times New Roman",serif'
  const ink='#31281e',red='#a83322',muted='#67533d'
  function lettering(text:string,y:number,family:string,size:number,color:string,width=495,weight=400,x=68){
    ctx.fillStyle=color
    do ctx.font=weight+' '+size--+'px '+family
    while(ctx.measureText(text).width>width && size>19)
    ctx.fillText(text,x,y,width)
  }
  function shadow(x:number,y:number,size:number){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size,size*.155)
    const shade=ctx.createRadialGradient(0,0,0,0,0,281)
    shade.addColorStop(0,'#51251056')
    shade.addColorStop(.62,'#67341324')
    shade.addColorStop(1,'#67341300')
    ctx.fillStyle=shade
    ctx.fillRect(-285,-285,570,570)
    ctx.restore()
  }
  function draw({title,subtitle,location,caption,brand,en}:Labels,paired:boolean){
    ctx.fillStyle='#fffaf0'
    ctx.fillRect(0,0,1200,630)
    ctx.globalAlpha=.56
    ctx.drawImage(landscape,0,-45,1200,675)
    ctx.globalAlpha=1
    const paper=ctx.createLinearGradient(0,0,890,0)
    paper.addColorStop(0,'#fffaf0ed')
    paper.addColorStop(.58,'#fffaf0b0')
    paper.addColorStop(1,'#fffaf000')
    ctx.fillStyle=paper
    ctx.fillRect(0,0,1200,630)
    ctx.drawImage(stamp,65,55,63,63)
    lettering(brand,101,en?latin:script,en?36:38,ink,390,400,143)
    lettering(location,206,sans,26,red,495,550)
    if(en){
      // Split long English names at the most balanced word boundary.
      ctx.font='bold 62px '+latin
      const two=ctx.measureText(title).width>500
      const splits=Array.from(title.matchAll(/ /g),m=>m.index!)
      const mid=splits.sort((a,b)=>Math.abs(a-title.length/2)-Math.abs(b-title.length/2))[0]
      if(two&&mid){
        const parts=[title.slice(0,mid),title.slice(mid+1)]
        const size=Math.min(62,Math.floor(495*62/Math.max(...parts.map(t=>ctx.measureText(t).width))))
        parts.forEach((text,i)=>lettering(text,282+i*67,latin,size,ink,500,700))
      }else lettering(title,313,latin,68,ink,500,700)
      lettering(subtitle,415,script,44,muted)
    }else{
      lettering(title,328,script,95,ink)
      lettering(subtitle,393,latin,36,muted)
    }
    ctx.fillStyle=red
    ctx.fillRect(69,466,52,4)
    lettering(caption,526,sans,26,muted,490,500)
    if(paired){
      shadow(977,403,.65)
      shadow(695,480,.42)
    }else shadow(872,496,1)
    ctx.drawImage(renderer.domElement,555,61,630,495)
    return canvas.toDataURL('image/jpeg',.89).split(',')[1]
  }
  return (name:string,labels:Labels[])=>{
    const dish=byName.get(name)!
    const bowl=servingFor(dish)
    const item=new Group()
    const primary=new Mesh(porcelainBody(true,bowl),coatings[finishFor(bowl)])
    item.add(primary,new Mesh(makeFood(dish,true,false).geometry,coatings.food))
    if(bowl.shape==='pair')item.add(brothBowl(primary,scallionSoup(),coatings.food))
    item.rotation.x=.679
    const {min,max}=new Box3().setFromObject(item,true)
    const scale=Math.min(2.61/(max.x-min.x),1.95/(max.y-min.y))
    item.scale.setScalar(scale)
    item.position.set(-(max.x+min.x)*scale/2,-(max.y+min.y)*scale/2,0)
    scene.add(item)
    renderer.render(scene,camera)
    const frames=labels.map(label=>draw(label,bowl.shape==='pair'))
    scene.remove(item)
    item.traverse(node=>{if(node instanceof Mesh)node.geometry.dispose()})
    return frames
  }
}
