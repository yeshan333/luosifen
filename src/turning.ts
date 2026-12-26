import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2, DoubleSide, MeshPhongMaterial, type Texture } from 'three/webgpu'
import { vessels, type Vessel } from './vessels.ts'
import { bound } from './layout.ts'
import { shopFinish, shopFinishes, shopGeometry } from './serveware.ts'

export function finishes(map:Texture){
  const make=(specular:string,shininess:number)=>new MeshPhongMaterial({
    map,vertexColors:true,side:DoubleSide,specular,shininess
  })
  return {...shopFinishes(),ceramic:make('#737581',72),earthen:make('#44372e',32),steel:make('#e5edf9',114)}
}
export const finishFor=(v:Vessel)=>v.kind!=='art'?shopFinish(v):v.shape==='steel'||v.motif==='step'?'steel':
  v.shape==='pot'||v.shape==='wood'?'earthen':'ceramic'

// Radius, height, row within a pattern. Heights are in opening radii.
// The dishes share just two datums, the surface of the food and the board.
type Section=[number,number,number]
type Form={foot:number,belly:Section[],rim?:Section[]}
const profiles:Record<string,Form>={
  soup:{foot:.44,belly:[
    [.51,-.611,199],[.626,-.551,184],[.746,-.47,166],[.834,-.378,148],
    [.904,-.275,122],[.957,-.149,88],[.985,-.042,60],[.997,.035,37]
  ]},
  round:{foot:.45,belly:[
    [.548,-.61,199],[.697,-.57,181],[.836,-.493,161],[.921,-.392,139],
    [.982,-.257,111],[1.008,-.14,80],[1.012,-.018,51],[1,.061,32]
  ]},
  bell:{foot:.38,belly:[
    [.47,-.596,193],[.591,-.522,175],[.712,-.426,148],[.81,-.315,118],
    [.893,-.188,89],[.95,-.05,57],[.99,.034,33]
  ],rim:[[1.027,.076,21],[1.033,.094,14],[1.02,.111,10],[1,.108,13],[.973,.082,18]]},
  flare:{foot:.407,belly:[
    [.52,-.589,193],[.675,-.496,175],[.793,-.39,149],[.88,-.267,112],
    [.94,-.125,72],[.981,-.018,47],[1.021,.041,32]
  ],rim:[[1.061,.074,19],[1.066,.094,15],[1.054,.109,10],[1.03,.109,13],[.988,.078,20]]},
  drum:{foot:.622,belly:[
    [.691,-.605,201],[.846,-.554,191],[.926,-.525,181],[.956,-.502,173],
    [.962,-.477,165],[.959,-.437,157],[.987,-.057,63],[.992,.004,35]
  ],rim:[[1.011,.034,27],[1.025,.064,19],[1.024,.09,11],[1.012,.107,10],[.989,.113,15],[.97,.098,20]]},
  pot:{foot:.558,belly:[
    [.645,-.612,189],[.761,-.571,179],[.887,-.482,153],[.975,-.371,127],
    [1.023,-.244,101],[1.038,-.135,79],[1.024,-.058,59],[.998,.005,39]
  ],rim:[[1.006,.036,32],[1.039,.052,24],[1.052,.08,19],[1.043,.104,15],[1.015,.121,11],[.987,.122,14],[.964,.109,19],[.957,.086,23]]},
  steel:{foot:.446,belly:[
    [.556,-.65,209],[.619,-.634,193],[.673,-.603,180],[.729,-.551,164],
    [.783,-.478,152],[.849,-.36,133],[.916,-.194,98],[.959,-.046,67],[.977,.038,39]
  ],rim:[[.989,.061,32],[1.027,.059,24],[1.048,.069,19],[1.055,.088,13],[1.047,.104,8],[1.03,.11,6],[.991,.109,9],[.972,.099,15],[.963,.076,24]]},
  wood:{foot:.493,belly:[
    [.527,-.565,216],[.562,-.544,209],[.623,-.542,200],[.773,-.484,180],
    [.87,-.385,154],[.942,-.291,125],[.988,-.172,93],[1.01,-.07,68],[1.024,.019,44]
  ],rim:[[1.03,.082,26],[1.021,.103,22],[1.002,.115,13],[.984,.112,15],[.963,.093,22]]}
}

function section(shape:string):Section[]{
  const {foot:r,belly,rim}=profiles[shape]
  const steel=shape==='steel'
  const neck=steel?-.663:shape==='wood'?-.589:-.631
  const lip:Section[]=rim??[[1.004,.077,24],[1,.102,18],[.986,.114,12],[.972,.11,9],[.959,.092,12]]
  // Inner return: a thin band of the exterior decoration under the lip,
  // followed by a blank strip of glaze. No sampling across other atlas rows.
  return [
    [.001,-.67,244],[r-.072,-.674,244],[r-.052,-.716,231],
    [r-.011,-.719,226],[r,-.708,222],[r+.004,neck,209],
    ...belly,...lip,
    [.952,.065,29],[.945,.05,35],[.944,.044,38],
    [.944,.044,245],[.932,.006,245],[.895,-.118,245],[.81,-.274,245],
    [.702,-.385,245],[.572,-.47,245],[.411,-.51,245],[.001,-.515,245]
  ]
}

// Four UV islands around one turned body. Duplicating only the junction
// columns prevents triangles from interpolating through neighbouring designs.
export function porcelainBody(fine:boolean,v:Vessel=vessels[0]){
  if(v.kind!=='art')return shopGeometry(fine,v)
  const rows=section(v.shape), count=rows.length
  const columns=fine?52:14
  const metal=finishFor(v)==='steel'
  const geo=new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)),columns,-Math.PI/4,Math.PI/2)
  const p=geo.getAttribute('position'),n=geo.getAttribute('normal')
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],col:number[]=[],idx:number[]=[]
  const X=(v.index%6)*512+16,Y=Math.floor(v.index/6)*256
  for(let quarter=0;quarter<4;quarter++){
    const a=quarter*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
    for(let i=0;i<p.count;i++){
      const row=i%count, t=Math.floor(i/count)/columns
      const [r,y,pixel]=rows[row]
      const x=c*p.getX(i)+s*p.getZ(i), z=c*p.getZ(i)-s*p.getX(i)
      const nx=c*n.getX(i)+s*n.getZ(i),nz=c*n.getZ(i)-s*n.getX(i)
      pos.push(x,y,z)
      norm.push(nx,n.getY(i),nz)
      uv.push((X+t*480)/3072,1-(Y+pixel)/2048)
      const k=(row<6?.63:.83+.17*bound((y+.6)/.49,0,1))*(pixel===245?.89:1)
      if(!metal){col.push(k,k,k);continue}
      // Broad reflections interrupted by narrow, brighter studio strips.
      const angle=Math.atan2(x,z)
      const light=(offset:number,width:number)=>Math.exp(-width*(1-Math.cos(angle+offset)))
      const glint=.55+.52*Math.sin(3*angle+.36)**2+.96*light(.42,92)+
        .65*light(-.56,31)+.79*light(-2.4,52)+.83*light(2.26,75)
      const f=k*(glint+.24*Number(r>1.01))*(.87+.18*n.getY(i))
      col.push(f*1.04,f*1.04,f*1.09)
    }
    for(const i of geo.index!.array)idx.push(i+quarter*p.count)
  }
  geo.dispose()
  const result=new BufferGeometry()
  for(const [name,array,stride] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',col,3]] as const){
    result.setAttribute(name,new Float32BufferAttribute(array,stride))
  }
  result.setIndex(idx)
  return result
}
