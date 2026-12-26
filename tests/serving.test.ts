import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshPhongMaterial, Texture, Vector3, type Object3D, type PerspectiveCamera } from 'three/webgpu'
import { byName, dishes } from '../src/atlas.ts'
import { makeFood } from '../src/food.ts'
import { animateFood } from '../src/pickup.ts'
import { layout,newView } from '../src/layout.ts'
import { arrange,eye } from '../src/space.ts'
import { Stage } from '../src/stage.ts'
import { picking,ServingMotion } from '../src/serving.ts'
import { chopstick } from '../src/strands.ts'
import { servingScale } from '../src/serveware.ts'
import { pair } from '../src/side.ts'
import { vesselFor } from '../src/vessels.ts'

const liu=byName.get('柳州螺蛳粉')!
const view=arrange(layout(1440,900,true,liu,dishes),true)
const near=(x:number,y:number,tolerance=1e-5)=>assert.ok(Math.abs(x-y)<tolerance,x+' ≠ '+y)

test('挑起圆粉、宽粉、粉丝时筷子刚性平移，挂粉截面不变，油珠随粉走，落在碗里的两端不动',()=>{
  for(const name of ['柳州螺蛳粉','南宁老友粉','南京鸭血粉丝汤']){
    const food=makeFood(byName.get(name)!,true)
    const {geometry:g,pickup}=food
    assert.ok(pickup,name)
    const rig=animateFood(food)
    const pos=g.getAttribute('position'),normal=g.getAttribute('normal')
    const rest=pos.array.slice(),n=normal.array.slice()
    const at=(i:number)=>new Vector3().fromBufferAttribute(pos,i)
    const original=(i:number)=>new Vector3().fromArray(rest,i*3)
    const offset={x:.216,y:.351,z:-.086}
    const step=new Vector3(offset.x,offset.y,offset.z)
    const pose={offset,sway:-.094,time:.2,steam:0}
    rig.apply(pose)
    for(const i of [pickup.first,pickup.gripEnd-1]){
      near(at(i).distanceTo(original(i).add(step)),0)
    }
    for(const t of pickup.threads){
      const first=t.first
      const last=first+t.rows*t.path.length-1
      near(at(first).distanceTo(original(first)),0)
      near(at(last).distanceTo(original(last)),0)
      near(at(first+40).distanceTo(original(first+40).add(step)),0)
      // The doubled-back strand has an extra arch above its last descent.
      // Measure 11 samples up from the foot of each strand's free span.
      const a=first+t.front-11
      const b=a+(t.rows-1)/2*t.path.length
      near(at(a).distanceTo(at(b)),original(a).distanceTo(original(b)))
      const middle=at(a).sub(original(a))
      assert.ok(middle.y>.06&&middle.y<.342&&middle.x<offset.x,'中段须自由弯曲')
      if(t.front>100){
        const loop=first+74
        assert.ok(at(loop).sub(original(loop)).y>.34,'两端搭在筷子上的回环随筷子抬起')
      }
      const bead=t.drops.find(b=>b.ring<t.front)
      if(bead){
        const v=first+bead.ring
        near(at(v).distanceTo(at(bead.first)),original(v).distanceTo(original(bead.first)))
      }
    }
    assert.deepEqual(pos.array.subarray(pickup.end*3),rest.subarray(pickup.end*3),'配料不随筷子移动')
    const firstPose=pos.array.slice()
    rig.apply({...pose,offset:{x:-.25,y:-.3,z:.25}})
    assert.ok(pos.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
    rig.apply(pose)
    assert.deepEqual(pos.array,firstPose,'往复拖动不积累形变')
    rig.reset()
    assert.deepEqual(pos.array,rest)
    assert.deepEqual(normal.array,n)
    g.dispose()
  }
})

test('汤面波峰由触点向外传播，油珠随汤面起伏，结束后顶点和光照法线都还原',()=>{
  const food=makeFood(liu,true)
  const {geometry:g,broth}=food
  assert.ok(broth&&food.steam)
  const p=g.getAttribute('position'),n=g.getAttribute('normal')
  const rest=p.array.slice(),normal=n.array.slice(),rig=animateFood(food)
  for(const age of [.12,.37]){
    rig.apply({offset:{x:0,y:0,z:0},time:age,sway:0,steam:.57,ripple:{x:.19,z:-.09,age}})
    let peak=0,radius=0
    for(let i=0;i<broth.surface;i++){
      const diff=p.getY(i)-rest[i*3+1]
      if(diff>peak){peak=diff;radius=Math.hypot(p.getX(i)-.19,p.getZ(i)+.09)}
    }
    assert.ok(peak>.003,'汤面没有实质高度变化')
    near(radius,1.48*age,.016)
    assert.notDeepEqual(p.array.subarray(broth.surface*3,broth.end*3),rest.subarray(broth.surface*3,broth.end*3))
    assert.notDeepEqual(n.array.subarray(0,broth.surface*3),normal.subarray(0,broth.surface*3))
    assert.deepEqual(p.array.subarray(broth.end*3),rest.subarray(broth.end*3))
  }
  rig.reset()
  assert.deepEqual(p.array,rest)
  assert.deepEqual(n.array,normal)
  g.dispose()
  const dry=makeFood(byName.get('桂林米粉')!,true)
  assert.ok(dry.pickup&&!dry.broth&&!dry.steam)
  dry.geometry.dispose()
})

test('不同转角和成对汤碗都从屏幕投回主碗，命中两根筷子，拒绝碗外点',()=>{
  for(const name of ['柳州螺蛳粉','长安滤粉']){
    const v=vesselFor(byName.get(name)!)
    const scale=servingScale(v),dx=v.shape==='pair'?pair.mainX:0,dz=v.shape==='pair'?pair.mainZ:0
    for(const yaw of [0,1.7,-2.8]){
      const camera=eye(view,{x:91,y:-57,zoom:1.34,yaw,pitch:.2})
      const hand=picking(camera,v)
      const screen=(x:number,y:number,z:number)=>camera.project({x:(x+dx)*scale,y:y*scale,z:(z+dz)*scale})
      const p=screen(-.4,.025,.62)
      const hit=hand.broth(p.x,p.y)!
      near(hit.x,-.4)
      near(hit.z,.62)
      const outside=screen(.76,.025,.71)
      assert.equal(hand.broth(outside.x,outside.y),undefined)
      for(const side of [1,-1]){
        const s=screen(...chopstick(1.33,side))
        assert.equal(hand.hit(s.x,s.y,false),true)
      }
      assert.equal(hand.hit(p.x,p.y,true),false)
    }
  }
})

test('动作按时收尾，停在手中的静态帧不计时，汤滴只在有汤时出现',()=>{
  for(const soup of [true,false]){
    const move=new ServingMotion('lift',0,false,soup)
    const samples=Array.from({length:84},(_,i)=>move.sample(i*30))
    assert.ok(samples[30]!.offset.y>.32)
    assert.equal(samples.some(p=>p?.drop!==undefined),soup)
    assert.equal(samples.some(p=>p?.ripple!==undefined),soup)
    assert.equal(samples.at(-1),undefined)
  }
  const still=new ServingMotion('lift',0,true,true)
  assert.ok(still.holding&&!still.running)
  const high=still.sample(100)!
  assert.ok(high.offset.y>.3&&!high.steam&&!high.ripple&&!high.drop)
  assert.deepEqual(still.sample(60000),high)
  const drag=new ServingMotion('drag',0,true,true)
  drag.drag({x:.16,y:-.18,z:0})
  near(drag.sample(13)!.offset.y,-.18)
  assert.equal(drag.running,false)
  drag.release(22)
  assert.equal(drag.sample(43),undefined)
})

test('图谱筷子避让文字，画布重置和进入赏碗后缓存里的粉束仍能回到精确原位',()=>{
  const texture=new Texture(),stage=new Stage(texture)
  const food=makeFood(liu,true),pickup=food.pickup!
  const original=food.geometry.getAttribute('position')
  const draw=(table:typeof view)=>{
    let frames=0
    stage.render({render(scene:Object3D){
      const matches:Mesh[]=[]
      scene.traverse(o=>{
        if(o instanceof Mesh&&o.geometry.getAttribute('position').count===original.count)matches.push(o)
      })
      assert.equal(matches.length,1)
      const model=matches[0],vertices=model.geometry.getAttribute('position')
      near(model.rotation.y,table.serving.yaw)
      if(table.serving.drop){
        for(const i of [pickup.first,pickup.gripEnd-1])near(vertices.getY(i),original.getY(i)-table.serving.drop)
      }else{
        assert.deepEqual(vertices.array,original.array)
        assert.deepEqual(model.geometry.getAttribute('normal').array,food.geometry.getAttribute('normal').array)
      }
      frames++
    }},table,eye(table,newView()),false)
    assert.equal(frames,1)
  }
  try{
    for(const [w,h] of [[1440,900],[390,844],[320,568],[568,320],[960,540],[720,1280]]){
      const graph=arrange(layout(w,h,true,liu,dishes),false)
      draw(graph)
      draw(graph)
      stage.resetSurface()
      draw(graph)
      draw(view)
    }
  }finally{stage.dispose();food.geometry.dispose();texture.dispose()}
})

test('挑粉时禁用整碗快照，静止后能复用原图，切换粉食后没有残留形变',()=>{
  const texture=new Texture()
  let copied=false,saves=0,draws=0,recalls=0
  const stage=new Stage(texture,texture,{
    save(){saves++;copied=true},clear(){copied=false},
    recall(){if(copied)recalls++;return copied}
  })
  let vessel:Float32Array|undefined,matrices:number[]|undefined
  const renderer={render(scene:Object3D,camera:PerspectiveCamera){
    draws++
    scene.updateMatrixWorld()
    const metal:Mesh[]=[]
    scene.traverse(o=>{
      if(o instanceof Mesh&&o.material instanceof MeshPhongMaterial&&o.material.shininess===147)metal.push(o)
    })
    if(!stage.liquid)return
    assert.equal(metal.length,1)
    const vertices=metal[0].geometry.getAttribute('position').array as Float32Array
    const transform=[...metal[0].matrixWorld.elements,...camera.matrixWorld.elements,...camera.projectionMatrix.elements]
    vessel??=vertices.slice()
    matrices??=transform
    assert.deepEqual(vertices,vessel)
    assert.deepEqual(transform,matrices)
  }}
  const camera=eye(view,newView())
  const frame=(table=view,pose?:ReturnType<ServingMotion['sample']>)=>stage.render(renderer,table,camera,false,'home',pose)
  try{
    frame()
    frame()
    assert.equal(draws,1)
    const motion=new ServingMotion('lift',0,false,true)
    for(let i=1;i<=14;i++)frame(view,motion.sample(i*60))
    assert.equal(draws,15)
    frame()
    frame()
    assert.equal(draws,15)
    assert.equal(recalls,1,'回落后才可取回整碗快照')
    assert.equal(saves,1,'活动帧不能覆盖整碗快照')
    frame(view,motion.sample(900))
    const dry=arrange(layout(1440,900,true,byName.get('桂林米粉')!,dishes),true)
    frame(dry)
    assert.equal(stage.liquid,false)
    frame()
    assert.equal(stage.liquid,true)
    assert.equal(draws,18)
    assert.equal(saves,3)
    assert.ok(vessel&&matrices)
  }finally{stage.dispose();texture.dispose()}
})
