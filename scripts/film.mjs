// Re-score an existing capture without re-encoding a single H.264 frame.
import { execFileSync, spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { score } from './score.mjs'

const id = 'FenAtlas-3D'
const film = 'dist/' + id + '.mp4'
const webm = 'dist/' + id + '.webm'
const binary = (candidates,flags,feature) => {
  const exe=candidates.find(x=>x && spawnSync(x,flags,{encoding:'utf8'}).stdout?.includes(feature))
  assert.ok(exe,'缺少媒体工具或编码器 · '+feature)
  return exe
}
export const ffmpeg = binary([process.env.FFMPEG_BIN,'ffmpeg','/opt/homebrew/bin/ffmpeg'],['-hide_banner','-encoders'],'libx264')
const ffprobe = binary([process.env.FFPROBE_BIN,join(dirname(ffmpeg),'ffprobe'),'ffprobe','/opt/homebrew/bin/ffprobe'],['-version'],'ffprobe version')
const inspect = path => JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-of','json',path])).streams
const run = (args,input) => execFileSync(ffmpeg,['-nostdin','-v','error',...args],{input,stdio:['pipe','pipe','inherit']})
const frameHash = path => run(['-i',path,'-map','0:v:0','-c:v','copy','-f','hash','-']).toString()

export async function addScore(source=film,{fallback=true}={}) {
  const picture=inspect(source).find(s=>s.codec_type==='video')
  assert.equal(picture?.codec_name,'h264')
  const seconds=Number(picture.duration)
  const {samples,rate}=score(seconds)
  await mkdir('.artifacts',{recursive:true})
  await mkdir('dist',{recursive:true})
  const work=await mkdtemp('.artifacts/sound-')
  const mp4=join(work,id+'.mp4'), vp9=join(work,id+'.webm')
  try{
    const music=['-f','s16le','-ar',String(rate),'-ac','2','-i','pipe:0']
    const tracks=['-map','0:v:0','-map','1:a:0','-map_metadata','-1','-metadata','title=中国粉食图谱 · Fen Atlas',
      '-metadata:s:a:0','title=柳江早市 · Morning on the Liu River']
    run(['-i',source,...music,...tracks,'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',mp4],samples)
    const [video,audio]=inspect(mp4)
    assert.equal(video.nb_frames,picture.nb_frames)
    assert.equal(frameHash(mp4),frameHash(source),'画面码流改变')
    assert.equal(audio.codec_name,'aac')
    assert.equal(audio.channels,2)
    assert.ok(Math.abs(Number(audio.duration)-seconds)<.025)
    run(['-xerror','-i',mp4,'-f','null','-'])
    console.log('《柳江早市》 · '+video.nb_frames+' 帧画面一致 · '+seconds.toFixed(3)+' s · '+rate+' Hz AAC')
    if(fallback){
      // The second source plays on installations without H.264/AAC support.
      run(['-i',source,...music,...tracks,'-c:v','libvpx-vp9','-row-mt','1','-threads','5','-tile-columns','1',
        '-deadline','good','-cpu-used','4','-b:v','0','-crf','26','-g','60','-pix_fmt','yuv420p',
        '-c:a','libvorbis','-q:a','6',vp9],samples)
      const [v,a]=inspect(vp9)
      assert.equal(v.codec_name,'vp9')
      assert.equal(a.codec_name,'vorbis')
      assert.equal(a.channels,2)
      run(['-xerror','-i',vp9,'-f','null','-'])
      await rename(vp9,webm)
      console.log(webm+' · VP9 + Vorbis')
    }
    const poster=join(work,'tour.webp')
    run(['-ss','4.15','-i',mp4,'-frames:v','1','-c:v','libwebp','-quality','90',poster])
    await rename(poster,'dist/tour.webp')
    await rename(mp4,film)
  }finally{await rm(work,{recursive:true,force:true})}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))await addScore(process.argv[2]||film)
