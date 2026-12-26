/// <reference types="@webgpu/types" />
import type { CameraView } from './space.ts'

// The bowl is fixed at the origin. These are all inputs to the camera and
// background transforms in Stage. Never round a pose to a nearby view.
export function sameProjection(a:CameraView,b:CameraView){
  return a.width===b.width&&a.height===b.height&&a.focal===b.focal&&
    a.focusX===b.focusX&&a.focusY===b.focusY&&a.pos.x===b.pos.x&&
    a.pos.y===b.pos.y&&a.pos.z===b.pos.z
}

export type Overview='home'|'custom'
type Shot={eye:CameraView,texture:GPUTexture}
export interface Overviews {
  recall(slot:Overview,eye:CameraView):boolean
  save(slot:Overview,eye:CameraView):void
  clear():void
}

// Preserve the default whole bowl and the last user framing during close-ups.
// A device-local blit avoids drawing the same mesh again with slightly different
// subpixel shading on Metal. No readback or stored screenshots are involved.
export function overviews(context:unknown):Overviews|undefined {
  if(typeof GPUCanvasContext==='undefined'||!(context instanceof GPUCanvasContext))return
  const config=context.getConfiguration?.()
  if(!config || !(config.usage&GPUTextureUsage.COPY_SRC) ||
    !['rgba8unorm','bgra8unorm'].includes(config.format))return
  const {device,format}=config
  const usage=GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST
  context.configure({...config,usage:config.usage|usage})
  const shots=new Map<Overview,Shot>()
  function copy(from:GPUTexture,to:GPUTexture){
    const commands=device.createCommandEncoder()
    commands.copyTextureToTexture({texture:from},{texture:to},[from.width,from.height])
    device.queue.submit([commands.finish()])
  }
  return {
    recall(slot,eye){
      const shot=shots.get(slot)
      if(!shot||!sameProjection(shot.eye,eye))return false
      const output=context.getCurrentTexture()
      if(output.width!==shot.texture.width||output.height!==shot.texture.height)return false
      copy(shot.texture,output)
      return true
    },
    save(slot,eye){
      const input=context.getCurrentTexture()
      const {width,height}=input
      // At most 24 MiB per view. Oversized displays still render normally.
      if(width*height*4>24*1024*1024)return
      let texture=shots.get(slot)?.texture
      if(!texture||texture.width!==width||texture.height!==height){
        texture?.destroy()
        texture=device.createTexture({size:[width,height],format,usage})
      }
      copy(input,texture)
      shots.set(slot,{eye,texture})
    },
    clear(){
      for(const shot of shots.values())shot.texture.destroy()
      shots.clear()
    }
  }
}
