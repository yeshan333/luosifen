// 《柳江早市》 / Morning on the Liu River. Original instrumental for Fen Atlas.
// 24 measures of 6/8. Numbers after the pitch are durations in eighths.
// The opening orbit lasts two bars. The last chord rings through the final shot.
import assert from 'node:assert/strict'
const rate = 48000
const tau = 2 * Math.PI
const pitch = name => {
  const [,note,sharp,octave] = /^([A-G])(#?)(\d)$/.exec(name)
  const semitones = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[note] + (sharp ? 1 : 0)
  return 440 * 2 ** ((12*(Number(octave)+1) + semitones - 69) / 12)
}

// Strings state the first question. A flute answers over the bowl gallery.
const phrases = [
  'A4:3 F#4 E4 A3', 'D4:2 - A3 D4 E4',
  'F#4:2 A4 E4:1.5 D4:0.5 B3', 'D4:3 - B3 D4',
  'E4 F#4 A4 B4:2 A4', 'F#4:2 E4 D4:2 A3',
  'B3:1.5 D4:0.5 E4 F#4:2 A4', 'E4:3 - A4 B4',
  'D5:2 B4 A4:1.5 F#4:0.5 A4', 'B4:3 - F#4 E4',
  'G4:1.5 A4:0.5 B4 D5:2 E5', 'C#5:2 B4 A4:2 -',
  'F#4:2 E4 D4 A3 D4', 'B3 D4 E4:2 - A4',
  'B4:1.5 A4:0.5 F#4 E4:2 D4', 'E4:3 - D4 E4',
  'F#4:2 A4 E4:1.5 D4:0.5 B3', 'D4:2 F#4 A4:2 B4',
  'E5:2 D5 B4 A4 F#4', 'A4:3 - A4 D5',
  'B4:2 F#4 A4:2 E4', 'G4:1.5 F#4:0.5 E4 D4:2 B3',
  'A3 D4 E4 A4:1.5 F#4:0.5 E4', 'D4:6'
]
const chords = {
  D:['D2','A2','D3','A3','E4','F#4'], bm:['B1','F#2','B2','D3','F#3','A3'],
  G:['G2','D3','G3','B3','D4','F#4'], A:['A2','E3','A3','C#4','E4','B4'],
  em:['E2','B2','E3','G3','B3','D4'], fs:['F#2','C#3','F#3','A3','C#4','E4'],
  da:['A2','D3','F#3','A3','D4','E4'], sus:['A2','E3','A3','B3','D4','E4']
}
const changes = 'D G D bm em da G sus D bm G A bm em G sus D bm G fs bm G sus D'.split(' ')

export function score(seconds) {
  assert.ok(seconds>0 && seconds<=180)
  assert.equal(phrases.length, changes.length)
  const n = Math.round(rate * seconds), step = seconds/(phrases.length*6)
  const left = new Float32Array(n), right = new Float32Array(n)
  let seed = 79367
  function random(){
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed / 4294967296
  }
  // Tiny timing, tuning and strength differences are fixed across builds.
  function voice(at, length, volume, pan, render){
    const start = Math.max(0, Math.round((at*step+.015*random()+.011*Math.sin(Math.PI*2*at/3))*rate))
    const end = Math.min(n,start+Math.round(length*rate))
    const a = Math.cos((pan+1)*Math.PI/4), b = Math.sin((pan+1)*Math.PI/4)
    const gain = volume * (.935+.13*random())
    for(let i=start;i<end;i++){
      const s = render((i-start)/rate) * gain * Math.min(1,(end-i)/960)
      left[i]+=s*a
      right[i]+=s*b
    }
  }
  // Paired plucked strings. Higher partials decay faster. A trace of
  // inharmonicity, a plectrum transient and a short pitch scoop shape the attack.
  function pluck(at,name,volume,pan=-.24,ring=1,bright=1){
    const f = pitch(name)*(1+(random()-.5)*.002)
    const q = tau*f, detune=.0014+random()*.0011
    const decay=ring*1.15*(330/f)**.16
    const pick=.115+random()*.087
    const partial=Array.from({length:8},(_,i)=>Math.sin((i+1)*Math.PI*pick)*bright**Math.min(i,3)/((i+1)**1.18))
    let noise=0
    voice(at,decay*2.5,volume,pan,t=>{
      const p=q*(t+.00041*(1-Math.exp(-t*38)))
      const k=t/decay
      let body=.29*Math.sin(p*(1+detune)+.12)*Math.exp(-3.2*k)
      for(let h=1;h<=partial.length;h++)
        body+=partial[h-1]*Math.sin(h*p*(1+.000033*h*h))*Math.exp(-(2.85+.48*h*h)*k)
      noise=noise*.65+(random()-.5)*.35
      return (body+noise*.62*Math.exp(-t*98))*(1-Math.exp(-t*500))
    })
  }
  function flute(at,name,length,vol){
    const f = pitch(name), sustain=Math.max(.08,step*length-.052), speed=4.75+.68*random()
    let phase=0, hiss=0, air=0
    voice(at,sustain+.15,vol,.20,t=>{
      const trem=Math.sin(tau*t*speed)
      const swell=(1-Math.exp(-t*32))*Math.exp(-Math.max(0,t-sustain)*24)
      const bend=1-.047*Math.exp(-32*t)+.0048*trem*(1-Math.exp(-5*t))-.007*Math.max(0,t-sustain)
      phase+=tau*f*bend/rate
      const tone=Math.sin(phase)+.23*Math.sin(phase*2+.22)+.135*Math.sin(phase*3+.67)+.048*Math.sin(phase*4)
      hiss+=.47*(random()-.5-hiss)
      air+=.084*(hiss-air)
      return (tone*(.92+.069*trem)+(.19+.77*Math.exp(-t*23))*(hiss-air))*swell
    })
  }
  function bass(at,name,volume,length){
    const q=tau*pitch(name)
    voice(at,step*length,volume,-.025,t=>{
      const p=q*(t+.0015*(1-Math.exp(-t*45)))
      return (1-Math.exp(-t*120))*Math.exp(-t*2.75)*
        (Math.sin(p)+.51*Math.sin(p*2)*Math.exp(-t*1.9)+.16*Math.sin(p*3)*Math.exp(-t*6))
    })
  }
  function drum(at,vol){
    voice(at,.33,vol,.04,t=>(1-Math.exp(-t*1000))*(Math.sin(tau*(83*t+1.62*(1-Math.exp(-t*47))))+
      .24*Math.sin(tau*197*t)*Math.exp(-t*18)+(random()-.5)*.26*Math.exp(-t*170))*Math.exp(-t*14))
  }
  function brush(at,vol,pan){
    let z=0
    voice(at,.13,vol,pan,t=>{
      const r=random()-.5
      const high=r-z
      z+=.55*high
      return high*(1-Math.exp(-t*550))*Math.exp(-t*32)
    })
  }
  function knock(at,vol,pan,f){
    voice(at,.21,vol,pan,t=>(1-Math.exp(-t*1700))*
      (Math.sin(tau*f*t)+.48*Math.sin(tau*f*1.53*t)+.28*(random()-.5))*Math.exp(-t*35))
  }
  // A quiet metallic rim on cuts to the serving vessels, tuned to the chord.
  function rim(at,name){
    const q=tau*pitch(name)
    voice(at,1.6,.054,.42,t=>(1-Math.exp(-t*415))*
      (Math.sin(q*t)+.32*Math.sin(q*2.718*t)+.13*Math.sin(q*4.49*t))*Math.exp(-3.85*t))
  }
  phrases.forEach((line,bar)=>{
    const start=bar*6, notes=chords[changes[bar]], last=bar===23
    const wind=(bar>=8 && bar<12) || (bar>=18 && bar<=20)
    const quiet=bar===0 || bar===1 || bar===7 || bar===15 || bar>=21
    bass(start,notes[0],.291,last?5:2.88)
    if(!quiet)bass(start+3.04,notes[1],.156,2.32)
    if (bar>=2 && bar!==7 && bar!==15) {
      // A soft pair of held, bowed tones behind the picked melody.
      for (const [index,pan] of [[2,-.52],[3,.56]]) {
        const q=tau*pitch(notes[index])
        const end=step*6
        voice(start,end+.48,wind?.029:.023,pan,t=>{
          const p=q*t+.096*Math.sin(30*t)+.08*Math.sin(12*t)
          const bow=.50*Math.sin(p)+.35*Math.sin(p*1.003)+.25*Math.sin(2*p)+.15*Math.sin(3*p)+.11*Math.sin(4*p)
          return bow*Math.min(1,t/.34)*Math.exp(-Math.max(0,t-end+.17)*6)
        })
      }
    }
    const pattern=last?[1,2,3,5]:bar%2?[2,4,3,1,5,4]:[2,3,4,1,3,5]
    pattern.forEach((ch,i)=>{
      if(!last && (i===3 || (quiet && (i===2 || i===5))))return
      pluck(start+(last?i*.065:i),notes[ch],last?.163:i===0?.155:.099,.41,last?1.95:1.12,.82)
    })
    let pos=0
    for (const mark of line.split(' ')){
      const [name,width='1']=mark.split(':'), len=Number(width)
      const time=start+pos
      if(name!=='-'){
        const accent=pos===0?1.08:len<1?.68:pos===3?1:.91
        if (wind) flute(time,name,len,.142*accent)
        else pluck(time,name,.322*accent,-.245, last?2.45:len>1.4?1.17:.92,1.125)
        if(wind && pos===0)pluck(time,notes[4],.153,-.35,1.55)
      }
      pos+=len
    }
    assert.equal(pos,6,'measure '+(bar+1))
    if(!quiet) {
      drum(start,.178)
      if(bar%4!==3)drum(start+3,.083)
      knock(start+3.02,.078,-.43,bar%2?834:716)
      for(const i of [0,2,3,5])brush(start+i,i%3?.094:.066,i%2?.36:-.35)
      if (bar%4===2)knock(start+5.52,.043,.4,1052)
    }
  })
  for(const [bar,note] of [[0,'A5'],[6,'D6'],[12,'F#5'],[15,'A5'],[20,'F#5'],[23,'D5']])rim(bar*6,note)
  for(const [when,note] of [[22,'F#4'],[28,'B4'],[37,'G4'],[42,'E4'],[73,'B4'],[79,'G4'],[85,'B4'],[100,'A4'],[105,'F#4']])
    flute(when,note,1.8,.061)
  // Small grace notes lead into a few downbeats. Answer the first phrase
  // with a brief tremolo near the end of the second statement.
  for (const [when,note] of [[12,'E4'],[24,'F#4'],[48,'B4'],[72,'E4'],[96,'E4'],[108,'D5'],[138,'A3']])
    pluck(when-.23,note,.126,-.19,.43,1.16)
  for (const [when,note] of [[7,'D4'],[36,'B3'],[102,'D4'],[127.5,'F#4']])
    for(const [i,vol] of [.053,.102,.061].entries())pluck(when+i*.257,note,vol,-.16,.61,1.08)
  // Several damped stereo reflections. A soft knee catches only the strongest
  // coincident string transients. The last note decays before the picture ends.
  for(const [ms,feedback,amount,channel] of [[41,.25,.147,0],[59,.26,.148,1],[103,.44,.107,0],[119,.46,.105,1],[173,.33,.085,1],[193,.34,.09,0]]){
    const delay=new Float32Array(Math.round(ms*.001*rate))
    const dst=channel?right:left, src=channel?left:right
    let smooth=0
    for(let i=0,j=0;i<n;i++,j=(j+1)%delay.length){
      smooth+=.39*(delay[j]-smooth)
      delay[j]=src[i]+feedback*smooth
      dst[i]+=smooth*amount
    }
  }
  const samples=Buffer.alloc(n*4)
  for(let i=0;i<n;i++){
    const fade=Math.min(1,i/(rate*.005),(n-1-i)/(rate*.46))
    samples.writeInt16LE(Math.round(28800*Math.tanh(left[i]*1.41)*fade),i*4)
    samples.writeInt16LE(Math.round(28800*Math.tanh(right[i]*1.41)*fade),i*4+2)
  }
  return {samples,rate}
}
