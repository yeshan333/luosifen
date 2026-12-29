// Decode the actual sprite from both the single-file build and the public
// stylesheet. Checking just the HTML class misses a file left out of staging.
import assert from 'node:assert/strict'
import { previews, previewColumns, previewRows } from '../src/previews.ts'

export async function checkPreview(page,url){
  const name='乾江沙谷米'
  const index=previews.findIndex(d=>d.name===name)
  assert.ok(index>=0)
  await page.setViewportSize({width:1440,height:900})
  await page.goto(url+'?lang=zh-CN&view=flat#'+encodeURIComponent(name))
  const cover=page.locator('#detail .cover.preview-photo')
  await cover.waitFor()
  assert.equal(await page.locator('#detail h1').textContent(),name)
  const tile=await cover.evaluate(async el=>{
    const css=getComputedStyle(el)
    const img=new Image()
    img.src=css.backgroundImage.slice(5,-2)
    await img.decode()
    return {width:img.naturalWidth,height:img.naturalHeight,
      source:img.src.startsWith('data:image/webp')?'inline':new URL(img.src).pathname,
      size:css.backgroundSize,position:css.backgroundPosition}
  })
  assert.equal(tile.source,url.startsWith('file:')?'inline':new URL('assets/previews.webp',url).pathname)
  assert.equal(tile.width*30*previewRows,tile.height*46*previewColumns)
  assert.equal(tile.size,previewColumns*100+'% '+previewRows*100+'%')
  const [x,y]=tile.position.split(' ').map(parseFloat)
  assert.ok(Math.abs(x*(previewColumns-1)/100-index%previewColumns)<.001)
  assert.ok(Math.abs(y*(previewRows-1)/100-Math.floor(index/previewColumns))<.001)
  const node=page.locator('#node-focus .shop-thumb .preview-photo')
  await node.waitFor()
  assert.deepEqual(await node.evaluate(el=>{
    const css=getComputedStyle(el)
    return [css.backgroundSize,css.backgroundPosition]
  }),[tile.size,tile.position])
  console.log('✓ 乾江沙谷米的平面节点和详情图使用同一格，可解码缩略图')
}
