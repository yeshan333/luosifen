import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, MeshPhongMaterial, PerspectiveCamera, SphereGeometry, Texture, Vector3, type Object3D } from 'three/webgpu'
import { byName, dishes } from '../src/atlas.ts'
import { layout, newView, type Point } from '../src/layout.ts'
import { arrange, eye, targets, incline, lowAngle, highAngle } from '../src/space.ts'
import { porcelainBody } from '../src/ceramics.ts'
import { makeFood, formOf, flavor } from '../src/food.ts'
import { Stage } from '../src/stage.ts'
import { setLocale } from '../src/i18n.ts'
import { closeUp, stopName } from '../src/lens.ts'
import { sameProjection, type Overview, type Overviews } from '../src/overview.ts'
import { selectDesign } from '../src/vessels.ts'

test('融安的大小钢碗并排落地，粉身标注瞄准主碗中的短粉，换用创作碗后撤下配汤',()=>{
  const paper=new Texture(),stage=new Stage(paper)
  const filter=byName.get('长安滤粉')!,scraped=byName.get('融水刮盆粉')!
  const table=arrange(layout(1440,900,true,filter,dishes),true)
  const primary=makeFood(filter,true)
  const reference=primary.markers.find(m=>m.name===filter.base)!
  const metal:Mesh[]=[]
  const renderer={render(scene:Object3D){
    metal.length=0
    scene.updateMatrixWorld(true)
    scene.traverse(o=>{
      if(o instanceof Mesh&&o.material instanceof MeshPhongMaterial&&o.material.shininess===147)metal.push(o)
    })
  }}
  try{
    stage.render(renderer,table,eye(table,newView()),false)
    assert.equal(metal.length,2)
    const [left,right]=metal.map(m=>new Box3().setFromObject(m,true)).sort((a,b)=>a.min.x-b.min.x)
    const radius=(b:Box3)=>(b.max.x-b.min.x)/2
    assert.ok(radius(left)<radius(right)*.8&&radius(left)>radius(right)*.45)
    assert.ok(Math.abs(left.min.y-right.min.y)<.00001)
    const centre=(b:Box3)=>b.getCenter(new Vector3()).setY(0)
    assert.ok(centre(left).distanceTo(centre(right))>radius(left)+radius(right),'两只碗的口沿不能穿插')
    const target=stage.markers.find(m=>m.name===filter.base)!
    const pos=new Vector3(...target.point)
    const main=metal.find(m=>m.getWorldPosition(new Vector3()).x>0)!
    const projected=main.localToWorld(new Vector3(...reference.point))
    assert.ok(pos.distanceTo(projected)<.00001,'标注必须随主碗的平移和缩放移动')
    assert.ok(reference.point[2]>.35&&pos.x>0)
    assert.equal(stopName(filter,filter.base),'短圆粉')
    assert.equal(stopName(scraped,scraped.base),'刮制米皮')
    selectDesign(filter.name,true)
    stage.render(renderer,table,eye(table,newView()),false)
    assert.equal(metal.length,0,'融安的创作款为单只瓷碗')
    assert.deepEqual(stage.markers,primary.markers)
  }finally{
    selectDesign(filter.name,false)
    primary.geometry.dispose()
    stage.dispose()
    paper.dispose()
  }
})

test('整碗只复用同一构图，原位更换器皿、粉食或画布后重新提交对应的模型',()=>{
  const paper=new Texture()
  const shots=new Map<Overview,ReturnType<typeof eye>>()
  const recalled:Overview[]=[]
  const frames:Overviews={
    save(slot,view){shots.set(slot,view)},
    recall(slot,view){
      const saved=shots.get(slot)
      if(!saved||!sameProjection(saved,view))return false
      recalled.push(slot)
      return true
    },
    clear(){shots.clear()}
  }
  const stage=new Stage(paper,paper,frames)
  const liu=byName.get('柳州螺蛳粉')!,gui=byName.get('桂林米粉')!
  const table=(d=liu)=>arrange(layout(1440,900,true,d,dishes),true)
  const first=table(),home=eye(first,newView())
  const zoom=eye(first,{...newView(),zoom:1.5})
  const moved=eye(first,{...newView(),zoom:1.5,x:20})
  const draws:Set<number>[]=[]
  const renderer={render(scene:Object3D){
    const ids=new Set<number>()
    scene.traverse(o=>{if(o instanceof Mesh)ids.add(o.geometry.id)})
    draws.push(ids)
  }}
  const draw=(camera=home,slot:Overview='home',plan=first)=>stage.render(renderer,plan,camera,false,slot)
  try{
    draw()
    draw(zoom,'custom')
    draw()
    draw(zoom,'custom')
    assert.deepEqual(recalled,['home','custom'])
    assert.equal(draws.length,2)
    draw(moved,'custom')
    assert.equal(draws.length,3,'平移后不能套用上一次的自选取景')
    draw()
    assert.equal(recalled.at(-1),'home')
    assert.equal(draws.length,3)
    selectDesign(liu.name,true)
    draw()
    assert.equal(draws.length,4,'换碗不能沿用同角度的铁盆画面')
    assert.ok([...draws[0]].some(id=>!draws[3].has(id)))
    assert.equal(shots.has('custom'),false,'旧碗的自选取景也要失效')
    selectDesign(liu.name,false)
    draw()
    assert.equal(draws.length,5)
    assert.ok([...draws[0]].some(id=>!draws[3].has(id)&&draws[4].has(id)),'切回时须重新使用原盆网格')
    // Switching inside the vessel lens is different from committing an
    // alternative whole-bowl view. Rebuild both meshes, retain only the
    // matching original view when the user returns from the preview.
    const before=recalled.length
    selectDesign(liu.name,true)
    stage.render(renderer,table(),zoom,false)
    assert.ok([...draws[3]].some(id=>!draws[4].has(id)&&draws[5].has(id)))
    selectDesign(liu.name,false)
    stage.render(renderer,table(),zoom,false)
    assert.ok([...draws[4]].some(id=>!draws[5].has(id)&&draws[6].has(id)))
    draw()
    assert.equal(draws.length,7)
    assert.deepEqual(recalled.slice(before),['home'])
    stage.resetSurface()
    assert.equal(shots.size,0)
    draw()
    assert.equal(draws.length,8)
    draw(home,'home',table(gui))
    assert.equal(draws.length,9)
    assert.ok(stage.markers.some(m=>m.name==='锅烧'))
  }finally{
    selectDesign(liu.name,false)
    stage.dispose()
    paper.dispose()
  }
  assert.equal(shots.size,0)
})

test('静止微距切语言保留同一帧，切换目标、转动、缩放、换碗和切换画布都重新绘制',()=>{
  const paper=new Texture(),stage=new Stage(paper)
  const table=(d=dishes[0],w=1440,inspect=true)=>arrange(layout(w,900,true,d,dishes),inspect)
  const drawn:number[]=[]
  const renderer={render(scene:Object3D){
    let meshes=0
    scene.traverse(o=>{if(o instanceof Mesh)meshes++})
    drawn.push(meshes)
  }}
  try {
    const first=table()
    stage.render(renderer,first,eye(first,newView()),true)
    assert.equal(drawn.length,1)
    assert.ok(drawn[0]>4)
    const marker=stage.markers.find(m=>m.name==='酸笋')
    assert.ok(marker)
    const {aim,view}=closeUp(first,dishes[0],marker)
    stage.render(renderer,first,eye(first,view,aim),true)
    assert.equal(drawn.length,2)
    setLocale('en')
    const next=table()
    assert.notEqual(next.plan,first.plan)
    const draw=(v=view,a=aim,target=next)=>stage.render(renderer,target,eye(target,v,a),true)
    assert.equal(draw(),false)
    assert.equal(drawn.length,2)
    const moved={...aim,x:aim.x+.18}
    draw(view,moved)
    assert.equal(drawn.length,3,'平移观察点必须更新投影')
    const rotated={...view,yaw:view.yaw+.15}
    draw(rotated,moved)
    assert.equal(drawn.length,4)
    const zoomed={...rotated,zoom:rotated.zoom+.15}
    draw(zoomed,moved)
    assert.equal(drawn.length,5)
    stage.resetSurface()
    draw(zoomed,moved)
    assert.equal(drawn.length,6,'画布被其他视图占用后要恢复原画面')
    const other=byName.get('桂林米粉')!
    draw(zoomed,moved,table(other))
    assert.equal(drawn.length,7,'相同角度换粉时必须重建场景')
    assert.ok(stage.markers.some(m=>m.name==='锅烧'))
    draw(zoomed,moved,table(other,1280))
    assert.equal(drawn.length,8)
    draw(zoomed,moved,table(other,1280,false))
    assert.equal(drawn.length,9)
    assert.ok(drawn[8]>drawn[7],'回到图谱时还要呈现其他粉食和关系线')
  }finally{
    setLocale('zh-CN')
    stage.dispose()
    paper.dispose()
  }
})

test('长帧不会跳过两段关系动画，调整视口后仍能落在终点，近景与减少动效模式按需静止',t=>{
  let time=100
  t.mock.method(performance,'now',()=>time)
  const paper=new Texture(), stage=new Stage(paper)
  const graph=(w:number,inspect=false)=>arrange(layout(w,800,true,dishes[0],dishes),inspect)
  let table=graph(1280)
  let points:Vector3[]=[]
  const render=(ms:number,animate=true)=>{
    time+=ms
    points=[]
    return stage.render({render(scene:Object3D){
      scene.traverse(o=>{
        if(o instanceof Mesh && o.geometry instanceof SphereGeometry)points.push(o.position.clone())
      })
    }},table,eye(table,newView()),animate)
  }
  try {
    assert.equal(render(0),true)
    assert.equal(points.length,table.plan.links.length)
    const [source,branch]=points
    assert.equal(render(1300),true)
    assert.ok(points[0].distanceTo(source)>0)
    assert.ok(points[1].equals(branch))
    for(let i=0;i<12;i++)assert.equal(render(30),true)
    assert.ok(points[1].distanceTo(branch)>0)
    table=graph(1312)
    for(let i=0;i<20;i++)assert.equal(render(30),true)
    assert.equal(render(30),false)
    const end=points
    assert.equal(render(1000),false)
    assert.deepEqual(points,end)
    table=graph(1312,true)
    assert.equal(render(0),false)
    assert.deepEqual(points,[])
    table=graph(1312)
    assert.equal(render(0,false),false)
    assert.deepEqual(points,end)
  } finally {stage.dispose();paper.dispose()}
})

test('近景与图谱用同一透视投影，转动、平移、视角极值和高倍缩放时，点击与配料坐标符合 Three.js 相机矩阵',()=>{
  let probes=0
  for(const [w,h] of [[320,480],[390,844],[844,390],[1024,768],[1440,900],[2560,1440]])for(const inspect of [false,true]){
    const data=layout(w,h,true,dishes[0],dishes)
    const table=arrange(data,inspect)
    for(const [yaw,elevation,zoom,x,y] of [[0,incline,1,0,0],[.394,.765,1.7,40,-28],[-2.5,lowAngle,.58,0,34],[5.4,highAngle,3.6,-56,12],[Math.PI*2,incline,1,0,0]]){
      const v={yaw,pitch:elevation-incline,x,y,zoom}
      const e=eye(table,v)
      const actual=new PerspectiveCamera(2*Math.atan(h/(2*e.focal))*180/Math.PI,w/h,.04,120)
      actual.position.set(e.pos.x,e.pos.y,e.pos.z)
      actual.lookAt(0,0,0)
      actual.setViewOffset(w,h,w*.5-e.focusX,h*.5-e.focusY,w,h)
      actual.updateMatrixWorld()
      const compare=(p:Point)=>{
        const ndc=new Vector3(p.x,p.y,p.z).project(actual)
        const ref=e.project(p)
        assert.ok(Math.abs((ndc.x+1)*w*.5-ref.x)<1e-6)
        assert.ok(Math.abs((1-ndc.y)*h*.5-ref.y)<1e-6)
        assert.ok(ndc.z>-1 && ndc.z<1)
        probes++
      }
      for(const p of table.points.values())compare(p)
      for(const p of [{x:.1,y:.96,z:.06},{x:1.518,y:1.09,z:-.3},{x:-.18,y:-.72,z:.8}])compare(p)
      const hits=targets(table,e,v)
      assert.equal(hits.length,data.nodes.length)
      if(inspect)assert.deepEqual(hits.filter(p=>!p.hidden).map(p=>p.node.label),[dishes[0].name])
      for(const hit of hits){
        if(hit.hidden)continue
        const projected=e.project(table.at(hit.node))
        assert.equal(projected.x,hit.x)
        assert.ok(Number.isFinite(hit.y+hit.labelY+hit.r))
        if(hit.hub)assert.ok(Math.abs(projected.y-hit.y)<.01)
        else {
          const radiusY=(hit.top+hit.bottom)*.5
          assert.ok(Math.abs(hit.y-radiusY-(projected.y-hit.top))<1e-5)
          assert.ok(Math.abs(hit.y+radiusY-(projected.y+hit.bottom))<1e-5)
          assert.ok(Math.abs(hit.y-projected.y)<radiusY)
        }
      }
    }
  }
  assert.ok(probes>750)
})

test('转台带来深度和遮挡变化，转一周返回原视图，碗壁有真实高度与厚度',()=>{
  const data=layout(1440,900,true,dishes[0],dishes)
  const table=arrange(data,false)
  const at=(yaw:number)=>eye(table,{...newView(),yaw})
  const before=at(0),half=at(Math.PI),after=at(Math.PI*2)
  const top=table.at(data.nodes.find(n=>n.id==='d10')!)
  const bottom=table.at(data.nodes.find(n=>n.id==='d31')!)
  assert.ok(before.project(top).depth>before.project(bottom).depth)
  assert.ok(half.project(top).depth<half.project(bottom).depth)
  assert.ok(half.project(top).scale>half.project(bottom).scale)
  for(const p of table.points.values()){
    const a=before.project(p), b=after.project(p)
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.00001)
  }
  for(const fine of [true,false]){
    const g=porcelainBody(fine)
    g.computeBoundingBox()
    assert.ok(g.boundingBox!.min.y<-.7&&g.boundingBox!.max.y>.1)
    const positions=g.getAttribute('position'), normals=g.getAttribute('normal')
    let inner=false,outer=false
    for(let i=0;i<positions.count;i++){
      if(positions.getY(i)>-.1||positions.getY(i)<-.4)continue
      const dot=positions.getX(i)*normals.getX(i)+positions.getZ(i)*normals.getZ(i)
      if(dot<-.4)inner=true
      if(dot>.4)outer=true
    }
    assert.ok(inner&&outer)
    g.dispose()
  }
})

test('米粉、粉饺、卷粉、短粉、粉冻和冲糊采用与文字相符的形态',()=>{
  for (const [name,form] of Object.entries({
    柳州螺蛳粉:'strands',贵阳叉烧圆子粉:'strands',南宁老友粉:'ribbons',南宁卷筒粉:'rolls',
    龙口粉丝:'bundle',贺州三角包:'dumplings',玉林槐花粉:'short',贵港藕粉:'paste',西湖藕粉:'paste',
    成都红糖冰粉:'dessert',川北凉粉:'jelly',沙河粉:'cut',琼海鸡屎藤粑仔:'rounds',福州鼎边糊:'flakes',
    唐山白薯粉坨:'sheets',融水刮盆粉:'sheets',长安滤粉:'short',
    乾江沙谷米:'pearls',雨露瓦片凉粉:'seared',建湖藕粉圆:'stuffed',通山包坨:'stuffed',
    双河凉糕:'cake',麻豆碗粿:'cake',北海鸡屎藤籺:'short',庆阳凉粉鱼:'short',宜昌凉虾:'short',
    龙冈米干:'ribbons',普洱花生汤米干:'ribbons',岐山醋粉:'ribbons',基隆鼎边趖:'flakes'
  }))assert.equal(formOf(byName.get(name)!),form,name)
  assert.equal(flavor(byName.get('桂林米粉')!).soup,false)
  assert.equal(flavor(dishes[0]).soup,true)
  assert.equal(flavor(dishes[0]).hot,true)
})

test('逐碗生成大小模型，验证真实顶点、索引、拾取点和配料来源',()=>{
  const seen=new Set<string>()
  for(const dish of dishes){
    for(const fine of [true,false]){
      const {geometry:g,markers,form}=makeFood(dish,fine)
      seen.add(form)
      const position=g.getAttribute('position')
      const normal=g.getAttribute('normal')
      const color=g.getAttribute('color')
      assert.equal(normal.count,position.count)
      assert.equal(color.count,position.count)
      assert.ok(position.count>100,dish.name)
      // Check both the graph models and the full meshes. The outer lip of
      // the steel bowl is wider than its inner wall.
      let radialMax=0
      for(let i=0;i<position.count;i++){
        if(position.getY(i)>.092)continue
        const x=position.getX(i),z=position.getZ(i)
        radialMax=Math.max(radialMax,x*x+z*z)
      }
      assert.ok(radialMax<=.95**2,dish.name+' 碗沿下的粉或汤超出内壁 '+Math.sqrt(radialMax))
      const indices=g.getIndex()!
      assert.equal(indices.count%3,0)
      assert.ok(indices.array.every(i=>i<position.count),dish.name)
      for(const attribute of [position,normal,color])assert.ok(attribute.array.every(Number.isFinite),dish.name)
      assert.ok(g.boundingSphere!.radius>.65 && g.boundingSphere!.radius<2.6,dish.name)
      if(fine){
        const uv=g.getAttribute('uv')
        assert.equal(uv.count,position.count,dish.name)
        assert.ok(uv.array.every(c=>Number.isFinite(c)&&c>=0&&c<=1&&(4*c)%1>=.04&&(4*c)%1<=.96),dish.name+' 食材纹理坐标')
        const names=markers.map(m=>m.name)
        assert.ok(names.includes(dish.base),dish.name)
        assert.equal(new Set(names).size,names.length)
        for(const m of markers){
          assert.ok(m.name===dish.base || dish.ingredients.includes(m.name),dish.name+' '+m.name)
          assert.ok(m.point.every(Number.isFinite))
          assert.ok(Math.hypot(m.point[0],m.point[2])<1.01)
        }
        if(dish===dishes[0]){
          assert.deepEqual(new Set(names),new Set(['酸笋','腐竹','螺蛳','木耳','花生','大米']))
          assert.ok(position.array.some((n,i)=>i%3===1&&n>1),'挑起的米粉和筷子')
        }
      }else assert.equal(markers.length,0)
      g.dispose()
    }
  }
  assert.deepEqual(seen,new Set([
    'strands','ribbons','rolls','jelly','dumplings','short','bundle','sheets','dessert','paste','rounds','flakes','cut',
    'pearls','stuffed','cake','seared'
  ]))
})
