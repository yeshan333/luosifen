import {
  Box3, Group, DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, Scene, SRGBColorSpace,
  TextureLoader, WebGPURenderer
} from 'three/webgpu'
import { finishFor, finishes, porcelainBody } from '../src/turning.ts'
import { vessels, servingFor, emptyWare, servingTiles, servingColumns, servingRows } from '../src/vessels.ts'
import { glazes } from '../src/ceramics.ts'
import { makeFood } from '../src/food.ts'
import { servingScale } from '../src/serveware.ts'
import { brothBowl, scallionSoup } from '../src/side.ts'
import { previews, previewColumns, previewRows } from '../src/previews.ts'
import { byName } from '../src/atlas.ts'

export async function render(url:string,shop=false,unit=10,foodOnly=false){
  const renderer=new WebGPURenderer({antialias:true,alpha:true})
  renderer.setSize(innerWidth,innerHeight)
  document.body.appendChild(renderer.domElement)
  await renderer.init()
  const scene=new Scene()
  const map=await new TextureLoader().loadAsync(url)
  map.colorSpace=SRGBColorSpace
  const paint=finishes(map)
  const factor=shop?366*unit/10:366
  const w=innerWidth/factor,h=innerHeight/factor
  const camera=new OrthographicCamera(-w,w,h,-h,.1,45)
  camera.position.z=24
  const key=new DirectionalLight('#fff3e4',1.74)
  key.position.set(-4,7,4)
  const fill=new DirectionalLight('#dbeaff',.94)
  fill.position.set(4,1,2)
  const rim=new DirectionalLight('#fff5df',1.05)
  rim.position.set(4,4,-3)
  scene.add(key,fill,rim,new HemisphereLight('#fffcf3','#e9d7cc',1.55))
  if(shop){
    const coatings=glazes(map)
    const tiles=foodOnly?previews.map(servingFor):servingTiles
    const columns=foodOnly?previewColumns:servingColumns,rows=foodOnly?previewRows:servingRows
    for(const [id,design] of tiles.entries()){
      const filled=foodOnly||id>=emptyWare.length
      const bowl=porcelainBody(true,design)
      const item=new Group()
      const primary=new Mesh(bowl,coatings[finishFor(design)])
      item.add(primary)
      const paired=design.shape==='pair'
      if(paired)item.add(brothBowl(primary,filled?scallionSoup():undefined,coatings.food))
      if(filled){
        const food=makeFood(foodOnly?previews[id]:byName.get(design.dish!)!,true,false)
        item.add(new Mesh(food.geometry,coatings.food))
      }
      item.rotation.x=filled?.603:.279
      const bounds=new Box3().setFromObject(item,true)
      const factor=Math.min(2.32/(bounds.max.x-bounds.min.x),1.46/(bounds.max.y-bounds.min.y),1.17)
      const scale=factor*(paired?1:Math.min(1,servingScale(design)))
      item.scale.setScalar(scale)
      const row=Math.floor(id/columns)
      const shiftX=paired?(bounds.min.x+bounds.max.x)*scale/2:0
      item.position.set(((id%columns+.5)*2/columns-1)*w-shiftX,(1-(row+.5)*2/rows)*h-
        (bounds.min.y+bounds.max.y)*scale/2,0)
      scene.add(item)
    }
  }else for(const design of vessels){
    const mesh=new Mesh(porcelainBody(true,design),paint[finishFor(design)])
    mesh.position.set((design.index%6-2.5)*w/3,(3.5-Math.floor(design.index/6))*h/4+.236,0)
    mesh.rotation.x=.219
    scene.add(mesh)
  }
  renderer.render(scene,camera)
  await new Promise(resolve=>requestAnimationFrame(resolve))
}
