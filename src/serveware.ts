import { BoxGeometry, Color, CubicBezierCurve, DoubleSide, Float32BufferAttribute, LatheGeometry, MeshPhongMaterial, Vector2 } from 'three/webgpu'
import type { Vessel } from './vessels.ts'

// Shop vessels have their own cross sections. Dimensions are relative to
// the serving, not measurements of an individual restaurant's tableware.
const plates=new Set(['plate','flower','skyplate','lotus'])
export const servingScale=(v:Vessel)=>v.kind==='art'?1:v.shape==='pair'?.644:v.shape==='teacup'?.765:v.shape==='earth'||v.shape==='large'?1.036:1
export const baseLift=(v:Vessel)=>v.kind==='art'?0:v.profile==='liuzhou'?.202:plates.has(v.shape)?.365:v.shape==='tile'?.584:v.shape==='shallow'?.259:0

export function shopFinishes(){
  const finish=(specular:string,shininess:number)=>new MeshPhongMaterial({vertexColors:true,side:DoubleSide,specular,shininess})
  return {
    glass: new MeshPhongMaterial({vertexColors:true,side:DoubleSide,specular:'#c8edeb',shininess:133,transparent:true,opacity:.76,depthWrite:false}),
    polished:finish('#e3e9ef',147),plain:finish('#7d7e77',71),
    pottery:finish('#614337',33),fibre:finish('#272016',14)
  }
}
export function shopFinish(v:Vessel){
  if(v.shape==='basin'||v.shape==='canteen'||v.shape==='pair'||v.shape==='hotpot')return 'polished'
  if(v.shape==='glass')return 'glass'
  if(v.shape==='earth'||v.shape==='claypot'||v.shape==='rust'||v.shape==='jar'||v.shape==='tile')return 'pottery'
  return v.shape==='paper'?'fibre':'plain'
}

type Row=[number,number,string?]
const white='f6f5ee'
// Sample the curve directly so a highlight moves smoothly over the turn.
function press(fine:boolean,a:Row,b:Row,c:Row,d:Row):Row[]{
  const point=([x,y]:Row)=>new Vector2(x,y)
  const curve=new CubicBezierCurve(point(a),point(b),point(c),point(d))
  return curve.getPoints(fine?88:12).map(p=>[p.x,p.y])
}
function outline(shape:string,fine:boolean):Row[]{
  // Liuzhou, Labao shop, side view. A pressed sheet curls over a narrow
  // flange, then follows a single continuous curve into the recessed base.
  // Keep the wet edge at the same radius as the broth in food.ts.
  if(shape==='liuzhou')return [
    [.001,-.502],[.37,-.502],[.404,-.503],[.427,-.508],[.442,-.515],
    [.455,-.517],[.485,-.517],[.501,-.514],[.512,-.507],[.52,-.497],
    ...press(fine,[.537,-.489],[.803,-.432],[.894,-.322],[.974,.019]),
    [.981,.033],[.992,.042],
    [1.006,.047],[1.036,.05],[1.049,.049],[1.056,.044],[1.063,.044],
    [1.071,.05],[1.075,.058],[1.074,.066],[1.069,.074],[1.058,.078],
    [1.042,.079],[1.006,.076],[.981,.073],[.964,.067],[.951,.057],
    [.942,.044],...press(fine,[.936,.025],[.858,-.285],[.77,-.404],[.527,-.452]),
    [.494,-.456],
    [.454,-.458],[.409,-.455],[.366,-.449],[.001,-.449]
  ]
  if(shape==='basin'||shape==='canteen'||shape==='hotpot'){
    // The other steel basins retain their wide, flat bottoms and short shoulders.
    // The wall of the Guilin bowl curves in much further under the rim.
    const wall:Row[]=shape==='canteen'?[
      [.001,-.686],[.405,-.686],[.426,-.696],[.443,-.718],[.481,-.719],
      [.504,-.71],[.532,-.684],[.62,-.641],[.721,-.563],[.814,-.448],
      [.886,-.307],[.941,-.132],[.966,-.019],[.971,.034]
    ]:shape==='hotpot'?[
      [.001,-.698],[.663,-.698],[.684,-.719],[.737,-.719],[.794,-.69],
      [.842,-.632],[.948,-.365],[1.014,-.124],[1.042,.035]
    ]:[
      [.001,-.694],[.64,-.694],[.683,-.694],[.698,-.712],[.732,-.719],
      [.781,-.719],[.814,-.71],[.854,-.689],[.89,-.65],[.911,-.595],
      [.918,-.53],[.923,-.471],[.926,-.436],[.93,-.413],
      [.96,-.121],[.969,-.032],[.971,.004],[.976,.024],[.981,.038],[.985,.045]
    ]
    const wide=shape==='hotpot'?1.11:shape==='basin'?1.069:1.037
    return [...wall,
      [wide-.068,.05],[wide-.032,.055],[wide-.012,.053],[wide-.003,.061],
      [wide,.072],[wide-.003,.082],[wide-.009,.089],[wide-.019,.092],
      [wide-.029,.093],[wide-.033,.088],[wide-.058,.086],[.982,.086],
      [.969,.077],[.956,.064],[.943,.043],
      [.937,.003],[.898,-.195],[.83,-.39],[.716,-.544],[.54,-.614],[.001,-.62]
    ]
  }
  if(shape==='shallow')return [
    [.001,-.431,white],[.518,-.43],[.536,-.46],[.59,-.46],[.611,-.414],
    [.705,-.391],[.837,-.326],[.944,-.221],[1.023,-.092],[1.067,.015],
    [1.062,.052],[1.044,.065],[1.019,.063],[.996,.045],[.943,-.064],
    [.859,-.19],[.715,-.296],[.594,-.342],[.001,-.345]
  ]
  if(plates.has(shape)){
    const border=shape==='lotus'?'27609b':shape==='skyplate'?'168dbe':white
    return [
      [.001,-.316,white],[.608,-.317],[.621,-.354],[.667,-.354],[.678,-.332],
      [.81,-.287],[.939,-.198],[1.017,-.113],[1.091,-.045],[1.141,.003],
      [1.152,.027,border],[1.148,.046],[1.124,.055],[1.059,.022],[.974,-.032,white],
      [.902,-.093],[.828,-.187],[.792,-.223],[.72,-.235],[.001,-.24]
    ]
  }
  if(shape==='paper')return [
    [.001,-.666,'ded1bb'],[.699,-.667],[.705,-.719],[.727,-.719],[.74,-.71,'f2e5cd'],
    [.75,-.676,'f9efd9'],[.968,.068],[.989,.061],[1.011,.067],[1.018,.085],
    [1.013,.105],[.994,.116],[.969,.11],[.955,.094],[.94,.038,'fff9f3'],[.714,-.662],[.001,-.662]
  ]
  if(shape==='jar')return [
    [.001,-.657,'774526'],[.569,-.664],[.582,-.719],[.647,-.719],[.684,-.67,'522d1a'],
    [.767,-.641],[.914,-.581,'855032'],[1.038,-.446],[1.086,-.284,'935636'],
    [1.083,-.19],[1.057,-.134],[1.003,-.078,'774224'],[.985,-.047],[.984,.034],
    [1.025,.058,'63341d'],[1.041,.086],[1.034,.118,'ad7146'],[1.007,.136],
    [.978,.132],[.953,.109,'6a3921'],[.951,.062],[.95,-.043],[1.014,-.198],
    [.97,-.374],[.84,-.497],[.59,-.575],[.001,-.582]
  ]
  if(shape==='earth'||shape==='claypot'){
    const clay=shape==='claypot'
    return [
      [.001,-.675,'8a5540'],[.44,-.68],[.477,-.719],[.538,-.719],
      [.565,-.654,clay?'281f18':'623923'],[.651,-.627],[.787,-.55],[.93,-.411],
      [clay?1.049:1.006,-.25,clay?'332319':'825137'],[clay?1.041:1.032,-.109],
      [1.01,-.018],[1.022,.011,'4c2e1e'],[1.069,.026],[1.086,.063],
      [1.076,.105,'694533'],[1.057,.125],[1.019,.129],[.972,.095,'503628'],
      [.943,.035],[.916,-.185],[.779,-.397],[.535,-.512],[.001,-.516]
    ]
  }
  const base=({
    black:'1e2327',teacup:'f5efe0',cream:'efdfb7',speckle:'282622',rust:'7e462d',
    orange:'f57532',sun:'f56116',yellow:'f3b43c',glass:'91b9ae'
  } as Record<string,string>)[shape]??white
  const round=['roundwhite','indigo','orange','glass','speckle','cream'].includes(shape)
  const band=({
    jade:'cc4330',rim:'26323c',indigo:'1c467c',yellow:'a9441b',leaf:'276853',
    blue:'243f85',wave:'153a81',sky:'468daf',rust:'462619',sun:'fff4de',glass:'477167'
  } as Record<string,string>)[shape]??base
  const line=({
    jade:'123b31',indigo:'224c81',leaf:'387358',yellow:'d99423',
    blue:'313e85',wave:'214e93',glass:'e0f4ee',sun:'fff2cd'
  } as Record<string,string>)[shape]??base
  const flare=shape==='large'||shape==='wave'||shape==='stripe'||shape==='sun'?.06:0
  const foot=shape==='teacup'?.33:.429
  return [
    [.001,-.674,base],[foot-.061,-.674],[foot-.046,-.719],[foot,-.719],
    [foot+.006,-.651],[.554,-.61],[round?.744:.676,-.547],
    [round?.891:.78,-.438],[round?.967:.868,-.304],[round?.999:.943,-.167],
    [1.008,-.038],[1.009+flare*.24,.028],[1.007+flare*.58,.07],[1.001+flare*.91,.092],[.99+flare,.107],
    [.979+flare,.112,base],[.976+flare,.112,band],[.965+flare*.88,.109],[.959+flare*.73,.102],[.957+flare*.7,.099,base],
    [.953+flare*.57,.081],[.952+flare*.5,.076,line],[.947+flare*.31,.063],[.938,.038],[.936,.033,base],
    [.925,-.005],[.824,-.261],[.674,-.386],[.487,-.503],[.001,-.526]
  ]
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
function steel(angle:number,y:number,r:number,ny:number,inner:boolean,curved:boolean){
  const reflect=(center:number,width:number)=>Math.exp(-width*(1-Math.cos(angle-center)))
  const bright=reflect(-.59,63)+.72*reflect(.29,38)+.86*reflect(1.32,110)+
    .6*reflect(-1.71,57)+.8*reflect(2.42,49)+.53*reflect(-2.86,34)
  const sky=.32+.113*Math.cos(7*angle+y*.25)+.099*Math.sin(4*angle-1.64*y)+.038*Math.sin(13*angle+y*.3)
  const bands=.66+.14*Math.cos(y*5.4)+.007*Math.sin(y*97)+.007*Math.sin(y*186)
  const streak=.53*reflect(.34,810)+.43*reflect(-.42,1390)+.42*reflect(-1.18,720)+.41*reflect(1.7,270)+.46*reflect(-2.64,360)
  const seam=1-.56*reflect(-.04,206)-.65*reflect(.78,320)-.31*reflect(-.987,401)
  const brush=.009*Math.sin(814*y+1.2*Math.sin(11*angle))+.008*Math.cos(419*y+angle*6)
  // The rounded belly reflects a progressively warmer, darker tabletop.
  // A step in reflectance at one normal angle would draw a false seam.
  const bend=curved?1-.75*clamp(-ny-.16):ny<-.2?.64-.21*Math.abs(ny):1
  const spec=y>.042&&r>.964?.28+.35*Math.cos(y*320+ny*1.6):0
  const edge=y>.04?.69:1
  const k=((sky+bright+streak)*bands+brush+spec)*seam
  const contact=curved?.34+.66*clamp((y+.516)*13):.56+.48*clamp((y+.712)*7)
  const f=Math.max(.044,k)*contact*bend*edge
  const warm=inner?.23*reflect(0,2):curved?.38*clamp((-y+.03)*2.3):.14*clamp((-y-.39)*3.2)
  // The curved inner edge catches the colour of the food below it.
  const amber=curved&&inner?clamp((.987-r)*19)*(.45+.39*reflect(Math.PI,1.2)):0
  return [f*(.89+warm+.64*amber),f*(.97-warm*.2-.29*amber),f*(1.08-warm*1.3-.71*amber)]
}

// This serving rests on a curved piece of fired clay. Keep the top surface
// and the angle of each row of fried jelly in the same coordinate system.
export const tileSurface=(z:number)=>-.015+.29*z*z
export function tileBody(fine:boolean){
  const geometry=new BoxGeometry(2.16,.12,1.52,fine?64:14,3,fine?48:12)
  const pos=geometry.getAttribute('position'),paint:number[]=[]
  const clay=new Color('#9a5135'),edge=new Color('#b76640')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),height=pos.getY(i)
    const u=x/1.08,w=z/.76
    const grain=Math.sin(x*381+z*201+height*49)*691.31
    const k=(.87+.13*(grain-Math.floor(grain))+.07*Math.sin(37*x-19*z))*(height<0?.71:1)
    const c=Math.abs(u)>.973||Math.abs(w)>.966?edge:clay
    pos.setXYZ(i,x*(1-.053*w**10*u**8),tileSurface(z)+height-.06,z*(1-.06*u**10*w**8))
    paint.push(c.r*k,c.g*k,c.b*k)
  }
  geometry.computeVertexNormals()
  geometry.setAttribute('color',new Float32BufferAttribute(paint,3))
  geometry.computeBoundingSphere()
  return geometry
}
export function shopGeometry(fine:boolean,v:Vessel){
  if(v.shape==='tile')return tileBody(fine)
  const metal=shopFinish(v)==='polished',pressed=v.profile==='liuzhou'
  const profile=outline(v.shape==='pair'?'canteen':v.profile??v.shape,fine)
  const rows:Vector2[]=[],colors:Color[]=[]
  let tint=new Color('#'+(profile[0][2]??white))
  for(let i=0;i<profile.length;i++){
    const [r,y,c]=profile[i],last=profile[i-1]
    if(c)tint=new Color('#'+c)
    const detail=fine&&!pressed&&(metal||v.shape==='speckle'||v.shape==='rust'||v.shape==='glass'||v.shape==='jar')
    const count=detail&&last?Math.max(1,Math.ceil(Math.abs(y-last[1])/.009)):1
    for(let j=1;j<=count;j++){
      const a=j/count
      rows.push(last?new Vector2(last[0]+a*(r-last[0]),last[1]+a*(y-last[1])):new Vector2(r,y))
      colors.push(tint)
    }
  }
  const innerStart=pressed?rows.findIndex(p=>p.y>.07&&p.x>1):rows.length*.55
  const geometry=new LatheGeometry(rows,fine?192:56)
  const pos=geometry.getAttribute('position'),normal=geometry.getAttribute('normal')
  const paint:number[]=[]
  for(let i=0;i<pos.count;i++){
    const row=i%rows.length, {x:r,y}=rows[row],a=Math.atan2(pos.getX(i),pos.getZ(i))
    if(metal){
      paint.push(...steel(a,y,r,normal.getY(i),row>innerStart,pressed))
      continue
    }
    if(v.shape==='lotus'||v.shape==='flower'){
      // Small scallops are cut into the actual lip, including the silhouette.
      const reach=clamp((r-.84)/.31),petals=v.shape==='lotus'?18:10
      const edge=(1-Math.cos(petals*a))*.5*reach
      const size=1-edge*(v.shape==='lotus'?.043:.014)
      pos.setXYZ(i,pos.getX(i)*size,y+edge*.022,pos.getZ(i)*size)
    }
    const c=colors[row]
    let factor=.79+.21*clamp((y+.52)*2)
    if(v.shape==='earth'||v.shape==='claypot')factor*=.961+.049*Math.sin(a*17)*Math.cos(43*y)
    if(v.shape==='jar'){
      const grit=Math.cos(139*Math.cos(a)+79*Math.sin(a)+351*y)*271
      factor*=.9+.16*(grit-Math.floor(grit))+.055*Math.sin(104*y+Math.cos(3*a))
    }
    if(v.shape==='paper')factor*=.985+.015*Math.cos(a*33)
    // Decorative details here are limited to colors and motifs in the
    // associated serving photo. The regional artwork has a separate atlas.
    if(v.shape==='rust')factor*=.93+.067*Math.sin(127*y+.37*Math.sin(3*a))+.04*Math.sin(17*a+104*y)
    if(v.shape==='glass')factor*=.94+.15*Math.sin(24*a+y)+.075*Math.cos(48*a+5*y)
    if(v.shape==='speckle'){
      const grain=Math.sin((i%((rows.length)*(fine?192:56)))*93.37)*314.159
      if(grain-Math.floor(grain)>.935)factor*=9
    }
    if(v.shape==='stripe'&&y>.025&&row>13){
      const k=Math.sin(79*a)*.25+.76
      paint.push(.13*k,.243*k,.439*k)
      continue
    }
    if(v.shape==='wave'&&y>.022&&row>13){
      const light=Math.sin(23*a+y*42)+.57*Math.cos(a*46-y*49)>.84
      if(!light)paint.push(.016,.083,.292)
      else paint.push(.84,.91,.94)
      continue
    }
    if(v.shape==='cream'&&y>.029&&row>14&&Math.cos(a*7+3*y)>.88)factor*=.11
    if(v.shape==='flower'&&r>.84&&row>10&&Math.cos(5*a+y*5)>.66){
      if(Math.sin(29*a+y*16)>.19)paint.push(.67,.085,.035)
      else paint.push(.61,.32,.058)
      continue
    }
    const blue=v.shape==='indigo' && y<-.03 && y>-.45 && Math.sin(a*19+y*17)+Math.cos(a*11-y*33)>.56
    if(blue)paint.push(.018,.053,.176)
    else paint.push(c.r*factor,c.g*factor,c.b*factor)
  }
  geometry.setAttribute('color',new Float32BufferAttribute(paint,3))
  if(v.shape==='lotus'||v.shape==='flower')geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}
