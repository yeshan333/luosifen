import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three/webgpu'
import { byName, dishes, exportGraph, search } from '../src/atlas.ts'
import { Clay, porcelainBody, type V } from '../src/ceramics.ts'
import { makeFood } from '../src/food.ts'
import { layout, newView } from '../src/layout.ts'
import { closeUp, interpolate, stops } from '../src/lens.ts'
import { Bed } from '../src/relief.ts'
import { isShaved } from '../src/shapes.ts'
import { arrange, eye, incline } from '../src/space.ts'
import { sweep } from '../src/strands.ts'
import { baseLift, servingScale, shopFinish } from '../src/serveware.ts'
import { vessels, designFor, serviceWare, served, servingFor, vesselFor, selectDesign,
  servingTiles, servingTileIndex, servingRows, servingColumns } from '../src/vessels.ts'
import { localizedGraph } from '../src/graph-export.ts'
import { setLocale, traditional } from '../src/i18n.ts'

const dish=(name:string)=>byName.get(name)!
const near=(a:number,b:number,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} 与 ${b} 偏差过大`)

test('可选风物创作覆盖实表，广西按地市匹配，图案钢碗仅用于桂林市区干拌，地名和语言切换不串碗',()=>{
  assert.equal(vessels.length,48)
  assert.equal(new Set(vessels.map(v=>v.area)).size,48)
  assert.equal(new Set(vessels.map(v=>v.name)).size,48)
  const covered=new Set<string>(),gx=new Set<string>()
  try{
    for(const locale of ['zh-CN','en','zh-TW'] as const){
      setLocale(locale)
      for(const d of dishes){
        const design=designFor(d)
        const city=d.place.split('·')[0]
        if(d.province==='广西'){
          gx.add(city)
          assert.equal(design.area.split('·')[0],city,d.name)
        }else assert.equal(design.area,d.province,d.name)
        covered.add(design.area)
        assert.ok(design.url.startsWith('https://'))
        assert.doesNotMatch(design.english+design.about,/\p{Script=Han}/u)
        assert.equal(design.shape==='steel',d.place==='桂林'&&d.method==='干拌',d.name)
      }
    }
  }finally{setLocale('zh-CN')}
  assert.equal(covered.size,vessels.length)
  assert.equal(gx.size,14)
  assert.equal(designFor(dish('柳州螺蛳粉')).motif,'orchid')
  assert.equal(designFor(dish('南宁老友粉')).motif,'brocade')
  assert.equal(designFor(dish('桂林米粉')).shape,'steel')
  assert.equal(designFor(dish('桂林原汤粉')).motif,'karst')
  assert.equal(traditional(designFor(dish('南宁老友粉')).name),'邕城錦花')
  assert.equal(isShaved(dish('川北凉粉')),true)
  assert.equal(isShaved(dish('当当凉粉')),false)
})

test('粉店器形按菜名查证，覆盖各省级地区和广西所有地市，未知条目只用无出处的通用示意',()=>{
  const examples=new Map(served.map(v=>[v.dish,v]))
  assert.equal(examples.size,served.length)
  const places=new Set<string>(),cities=new Set<string>()
  for(const [name,v] of examples){
    const d=dish(name!)
    assert.ok(d,name)
    assert.equal(servingFor(d),v)
    assert.ok(['local','example','historic','shop'].includes(v.kind))
    assert.ok(v.url&&v.name&&v.english&&v.note&&v.about)
    for(const link of [v.url,v.extra,v.photo].filter(Boolean))assert.equal(new URL(link!).protocol,'https:')
    assert.doesNotMatch(v.english+v.about,/\p{Script=Han}/u)
    places.add(d.province)
    if(d.province==='广西')cities.add(d.place.split('·')[0])
  }
  assert.equal(places.size,34)
  assert.equal(cities.size,14)
  for(const d of dishes){
    const v=vesselFor(d)
    if(examples.has(d.name)){
      assert.equal(v,examples.get(d.name))
    }else{
      assert.equal(v.kind,'generic',d.name)
      assert.deepEqual([v.url,v.photo,v.extra],['',undefined,undefined])
    }
  }
  for(const name of ['柳州螺蛳粉','柳州炒螺蛳粉','柳州干捞螺蛳粉','柳州牛杂螺蛳粉']){
    assert.equal(servingFor(dish(name)).shape,'basin')
  }
  for(const [name,shape] of Object.entries({'柳州螺蛳粉火锅':'hotpot','桂林米粉':'canteen','桂林马肉粉':'teacup',
    '长安滤粉':'pair','融水刮盆粉':'canteen','南宁老友粉':'jade','防城卷粉':'plate',
    '蒙自过桥米线':'earth','兰州高担酿皮':'plate','青岛海凉粉':'glass'})){
    assert.equal(vesselFor(dish(name)).shape,shape,name)
  }
  const liu=dish('柳州螺蛳粉'),v=servingFor(liu)
  assert.equal(v.kind,'local')
  assert.equal(v.name,'柳州铁盆')
  assert.equal(traditional(v.name),'柳州鐵盆')
  assert.equal(new URL(v.url).hostname,'a.lzgd.com.cn')
  assert.match(v.note,/不锈钢/)
  assert.equal(vesselFor(dish('桂林马肉粉')).kind,'historic')
  try{
    selectDesign(liu.name,true)
    assert.equal(vesselFor(liu),designFor(liu))
    assert.equal(vesselFor(dish('柳州牛杂螺蛳粉')).shape,'basin')
    assert.equal(servingFor(liu),v)
  }finally{selectDesign(liu.name,false)}
  assert.equal(vesselFor(liu),v)
})

test('混合搜铁盆和三语图谱查到相同用碗记录，临时创作不污染导出，通用器形不写入图谱',()=>{
  const basins=['柳州螺蛳粉','柳州炒螺蛳粉','柳州干捞螺蛳粉','柳州牛杂螺蛳粉']
  for(const query of ['柳州铁盆','柳州 鐵盆','liuzhou tiepiang','Liuzhou steel basin']){
    assert.deepEqual(search(query).map(d=>d.name),basins,query)
  }
  assert.deepEqual(search('桂林 鋼碗').map(d=>d.name),['桂林米粉'])
  const focus=basins[0]
  selectDesign(focus,true)
  try{
    const graph=exportGraph()
    const links=graph.edges.filter(e=>e.relation==='用碗资料')
    assert.equal(links.length,served.length)
    assert.equal(graph.nodes.filter(n=>n.type==='盛器').length,links.length)
    for(const v of served){
      const id='盛器/'+v.dish,record=graph.nodes.find(n=>n.id===id)!
      assert.equal(record.label,v.name)
      assert.equal(record.kind,v.kind)
      assert.equal(record.shape,v.shape)
      assert.deepEqual(record.references,[v.url,v.photo,v.extra].filter(Boolean))
      assert.ok(links.some(e=>e.from==='粉食/'+v.dish&&e.to===id))
    }
    for(const lang of ['en','zh-TW'] as const){
      const records=localizedGraph(lang,graph).nodes
      for(const v of served){
        const record=records.find(n=>n.id==='盛器/'+v.dish)!
        assert.equal(record.label,lang==='en'?v.english:traditional(v.name))
        assert.equal(record.description,lang==='en'?v.about:traditional(v.note))
        assert.equal(record.category,graph.nodes.find(n=>n.id===record.id)!.category)
        assert.ok(record.categoryLabel)
        if(lang==='en')assert.doesNotMatch(String(record.categoryLabel),/\p{Script=Han}/u)
        assert.deepEqual(record.references,[v.url,v.photo,v.extra].filter(Boolean))
      }
    }
    const small=exportGraph([dish(focus),dish('沙河粉')])
    assert.deepEqual(small.nodes.filter(n=>n.type==='盛器').map(n=>n.label),['柳州铁盆'])
    assert.equal(vesselFor(dish(focus)).kind,'art')
  }finally{selectDesign(focus,false)}
})

test('日常用碗两档网格都贴合底座，铁盆宽底直壁翻边，桂林钢碗收底，档案图与盛粉图无串格',()=>{
  const cells=new Set<number>()
  for(const v of serviceWare){
    for(const filled of v.dish?[false,true]:[false]){
      const cell=servingTileIndex(v,filled)
      assert.ok(cell>=0&&cell<servingRows*servingColumns)
      assert.equal(servingTiles[cell].shape,v.shape)
      if(filled)assert.equal(servingTiles[cell].dish,v.dish)
      cells.add(cell)
    }
    for(const fine of [true,false]){
      const g=porcelainBody(fine,v),p=g.getAttribute('position')
      g.computeBoundingBox()
      near(g.boundingBox!.min.y,-.719+baseLift(v))
      assert.ok(g.boundingBox!.max.y>=.05)
      for(const key of ['position','normal','color']){
        const a=g.getAttribute(key)
        assert.equal(a.count,p.count)
        assert.ok(a.array.every(Number.isFinite),v.shape+' '+key)
      }
      if(v.shape==='basin'||v.shape==='canteen'||v.shape==='pair'){
        assert.equal(shopFinish(v),'polished')
        let foot=0,wall=0,lip=0
        for(let i=0;i<p.count;i++){
          const r=Math.hypot(p.getX(i),p.getZ(i)),y=p.getY(i)
          if(y<-.712)foot=Math.max(foot,r)
          if(y<0)wall=Math.max(wall,r)
          if(y>.04)lip=Math.max(lip,r)
        }
        assert.ok(v.shape==='basin'?foot>.75:foot<.51)
        assert.ok(lip>wall+.055)
        if(v.shape==='basin')assert.ok(lip>1.06&&wall<1)
      }
      g.dispose()
    }
  }
  assert.equal(cells.size,servingTiles.length)
  assert.ok(servingScale(servingFor(dish('桂林马肉粉')))<servingScale(servingFor(dish('桂林米粉'))))
})

test('四个碗壁接缝的顶点与法线连续，大小两档网格只采样本地纹样，圈足落在托盘上',()=>{
  const outlines=new Set<string>()
  for(const v of vessels)for(const fine of [true,false]){
    const g=porcelainBody(fine,v),p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv')
    assert.equal(uv.count,p.count)
    g.computeBoundingBox()
    near(g.boundingBox!.min.y,-.719)
    assert.ok(g.boundingBox!.max.y>.1)
    const length=p.count/4
    let rows=0
    while(uv.getX(rows)===uv.getX(0))rows++
    assert.ok(rows>12&&Number.isInteger(length/rows))
    const profile=[]
    for(let i=0;i<p.count;i++){
      const x=uv.getX(i)*3072-v.index%6*512,y=(1-uv.getY(i))*2048-Math.floor(v.index/6)*256
      assert.ok(x>15.9&&x<496.1&&y>=5&&y<=246,v.area+' UV 越界')
      if(i<rows)profile.push(Math.hypot(p.getX(i),p.getZ(i)).toFixed(4))
    }
    for(let section=0;section<4;section++)for(let i=0;i<rows;i++){
      const left=(section+1)*length-rows+i,right=((section+1)%4)*length+i
      for(const attr of [p,n]){
        near(attr.getX(left),attr.getX(right))
        near(attr.getY(left),attr.getY(right))
        near(attr.getZ(left),attr.getZ(right))
      }
      near(uv.getX(left)-uv.getX(right),480/3072)
      near(uv.getY(left),uv.getY(right))
    }
    outlines.add(profile.join(','))
    g.dispose()
  }
  assert.equal(outlines.size,8)
})

test('宽粉从碗中弯上筷子时横截面仍扁平，法平面贴合切线，沿途不翻转',()=>{
  const path:V[]=[[0,0,-.6],[0,0,-.35],[0,.05,-.14],[0,.25,0],[0,.7,0],[0,.9,0]]
  const clay=new Clay(true,true),segments=45
  const centers=sweep(clay,path,{width:.06,depth:.008,segments,hanging:true},'#fff')
  const at=(i:number,j:number)=>new Vector3().fromArray(clay.positions,3*(j*(segments+1)+i)).sub(centers[i])
  for(let i=1;i<segments;i++){
    const tangent=centers[i+1].clone().sub(centers[i-1]).normalize()
    const width=at(i,0)
    assert.ok(width.x>.057)
    near(width.dot(tangent),0)
    const excess=Array.from({length:14},(_,j)=>at(i,j).cross(width.clone().normalize()).length())
    const thickness=Math.max(...excess)
    assert.ok(thickness>.006 && thickness<.011)
  }
})

test('撒料高度取三角面内部插值，累加新配料，忽略筷子和下层几何体',()=>{
  const model=new Clay(true)
  const surface=(height:number)=>model.patch(1,1,(u,v)=>[u-.5,height+u*.2,v-.5],'#fff')
  surface(.02)
  const bed=new Bed(model)
  near(bed.at(.25,0),.17)
  near(bed.at(-.25,0),.07)
  surface(.18)
  surface(.75)
  surface(-.15)
  bed.update()
  near(bed.at(.25,0),.33)
  near(bed.at(-.25,0),.23)
  assert.ok(bed.at(.81,0)<0)
})

test('每个微距目标随视角转动后仍落在观察中心，支持相对平移和缩放，跨越正后方取短弧',()=>{
  for(const d of [dishes[0],dish('南宁卷筒粉'),dish('川北凉粉'),dish('沙河粉')]){
    const {markers,geometry}=makeFood(d,true)
    const list=stops(d,markers)
    assert.equal(list[0].name,d.base)
    for(const [w,h] of [[375,667],[568,320],[1440,900]]){
      const table=arrange(layout(w,h,true,d,dishes),true)
      for(const marker of [undefined,...list]){
        const {aim,view}=closeUp(table,d,marker)
        if(!marker)assert.ok(view.pitch+incline<.25)
        for(const turn of [0,.79,2.93,-5.8]){
          const v={...view,yaw:view.yaw+turn,zoom:turn?3.58:view.zoom,x:17,y:-21}
          const e=eye(table,v,aim)
          const actual=new PerspectiveCamera(2*Math.atan(h/(2*e.focal))*180/Math.PI,w/h,.04,120)
          actual.position.set(e.pos.x,e.pos.y,e.pos.z)
          actual.lookAt(0,0,0)
          actual.setViewOffset(w,h,w*.5-e.focusX,h*.5-e.focusY,w,h)
          actual.updateMatrixWorld()
          const p=new Vector3(aim.x,aim.y,aim.z).project(actual)
          near((p.x+1)*w*.5,table.center.x+v.x)
          near((1-p.y)*h*.5,table.center.y+v.y)
        }
      }
    }
    geometry.dispose()
  }
  const a={...newView(),yaw:3.1},b={...newView(),yaw:-3.1}
  const zero={x:0,y:0,z:0}
  near(interpolate(a,b,zero,zero,.5).view.yaw,Math.PI)
})
