import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three/webgpu'

// A small, shared set of material samples. Vertex colour supplies the recipe's
// tint and baked occlusion. The three maps supply grain, relief and wetness.
export const tiles={
  rice:0, glass:1, oil:2, broth:3,
  beef:4, crust:5, curd:6, bamboo:7,
  leaf:8, ear:9, kernel:10, pepper:11,
  crumbs:12, wood:13, dough:14, plain:15,
} as const
export type Surface=keyof typeof tiles
const side=160, size=side*4
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>x*x*(3-2*x)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

export function foodMaps() {
  const rgb=new Uint8Array(size*size*4)
  const shine=new Uint8Array(rgb.length)
  const normal=new Uint8Array(rgb.length)
  const heights=new Float32Array(side*side)
  let seed=2534351
  const noise=Float32Array.from({length:65536},()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296-.5
  })
  const grain=(x:number,y:number)=>{
    const i=Math.floor(x),j=Math.floor(y)
    const u=smooth(x-i),v=smooth(y-j)
    const id=(i+257*j)&65535
    return mix(mix(noise[id],noise[(id+1)&65535],u),mix(noise[(id+257)&65535],noise[(id+258)&65535],u),v)
  }
  for(const surface of Object.keys(tiles) as Surface[]){
    const slot=tiles[surface]
    const origin=(slot%4+Math.floor(slot/4)*size)*side
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const i=(origin+y*size+x)*4
      const f=noise[(y*side+x)&65535], a=grain(x*.051,y*.062)
      const b=grain(x*.173,y*.185), c=grain(x*.4,y*.4)
      const ripple=grain(x*.125+a,y*.25+b)
      let value=.96+.05*b, strength=.22, relief=.022*c, tint=0
      switch(surface){
        case 'rice':case 'glass': {
          // The direction of extrusion follows the U axis, including a bend
          // over the chopsticks. Oil streaks run along the strand.
          const thread=grain(x*.053, y*.31+a*1.7)
          const drop=clamp((ripple+.23*c-.27)*9)
          value=.965+.052*a+.072*thread+.02*f-drop*.054
          strength=(surface==='glass'?.62:.425)+.27*b+.27*drop
          relief=.072*thread+.028*c+.09*drop
          break
        }
        case 'broth': {
          const puddle=grain(x*.13+b,y*.12+a)
          const oil=clamp((puddle+.19*b-.09)*12)
          const ring=1-clamp(Math.abs(puddle+.19*b-.09)*20)
          strength=.44+oil*.38+ring*.17+.15*f
          value=.74+oil*.22+c*.22+ring*.14
          tint=(1-oil)*.34
          relief=.31*puddle+.085*c+.17*oil+.16*ring
          break
        }
        case 'oil':
          value=.973+.071*b
          strength=.91+.13*a
          relief=.11*a+.054*b
          break
        case 'beef': {
          const s=y+Math.sin(x*.069+y*.13)*2+a*6+b*2
          const fibre=grain(x*.085,s*.63)
          const seam=clamp((grain(x*.024,s*.079)+.09*c-.265)*10)
          value=.78+.22*a+.31*fibre+.18*c+.23*seam+.086*f
          strength=.19+.24*seam+.23*f
          relief=fibre*.48+c*.27+f*.115+seam*.4
          tint=.13*seam
          break
        }
        case 'curd':case 'crust': {
          const bubbles=clamp((grain(x*.28+2*a,y*.27+b)+.24*c+.22*f-.178)*6.5)
          const ridge=grain(x*.118,y*.29+a*2.2)
          value=.851+.23*ridge+.17*f-.29*bubbles+.19*b
          strength=.28+.32*c-.11*bubbles
          relief=.76*ridge+.43*c+.27*f-.77*bubbles
          tint=bubbles*.5
          break
        }
        case 'leaf':case 'bamboo':case 'wood': {
          const wood=surface==='wood', leaf=surface==='leaf'
          const fibre=grain(x*(wood?.038:.074),y*.61+a*(leaf?6:1.4))
          value=.87+.3*fibre+.21*a+.127*b+.081*f
          strength=(wood?.186:leaf?.29:.34)+.33*b
          relief=fibre*(wood?.088:.242)+.21*a+.06*f
          break
        }
        case 'ear':
          value=.76+a*.32+.21*b+.16*c
          strength=.43+.31*ripple
          relief=.24*ripple+.44*a+.067*f
          break
        case 'kernel':case 'crumbs':
          value=.85+.21*b+.23*c+.12*f
          strength=.212+.2*b
          relief=.33*a+.32*c+.087*f
          break
        case 'pepper':
          value=.92+.083*a+.128*b+.117*c
          strength=.463+.35*c
          relief=.13*b+.098*c
          break
        case 'dough':
          value=.948+.083*a+.081*b+.06*f
          strength=.28+.18*b
          relief=.21*a+.076*b+.048*f
          break
      }
      rgb[i]=255*clamp(value+tint*.2)
      rgb[i+1]=255*clamp(value-tint*.29)
      rgb[i+2]=255*clamp(value-tint*.42)
      shine[i]=shine[i+1]=shine[i+2]=255*clamp(strength)
      heights[x+y*side]=relief
      normal[i+3]=shine[i+3]=rgb[i+3]=255
    }
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const i=(origin+y*size+x)*4, j=y*side+x
      const dx=x&&x<side-1 ? heights[j-1]-heights[j+1]:0
      const dy=y&&y<side-1 ? heights[j-side]-heights[j+side]:0
      const k=127/Math.sqrt(1+dx*dx+dy*dy)
      normal[i]=128+dx*k
      normal[i+1]=128+dy*k
      normal[i+2]=128+k
    }
  }
  function pack(bytes:Uint8Array) {
    const tex=new DataTexture(bytes,size,size)
    tex.magFilter=LinearFilter
    tex.minFilter=LinearMipmapLinearFilter
    tex.generateMipmaps=true
    tex.needsUpdate=true
    return tex
  }
  return {grain:pack(rgb),relief:pack(normal),gloss:pack(shine)}
}
