// Optional. The distributed WOFF2 subset is sufficient for all normal builds.
import { execFileSync } from 'node:child_process'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { traditional } from '../src/i18n.ts'
import { dishes, groups, provinces } from '../src/atlas.ts'

const original=process.argv[2] || '.tools/MaShanZheng-Regular.ttf'
const text=['中国粉食图谱地域总览全国粉食我的收藏',...Object.keys(groups),...provinces,...dishes.map(d=>d.name)]
text.push(...text.map(traditional))
const unique=[...new Set(text.join(''))].join('')
const file='.artifacts/heading-characters.txt'
await mkdir('.artifacts',{recursive:true})
await writeFile(file,unique)
await stat(original)
execFileSync('uv',['run','--with','fonttools','--with','brotli','pyftsubset',original,
  '--text-file='+file,'--flavor=woff2','--output-file=assets/title.woff2'],{stdio:'inherit'})
execFileSync('uv',['run','--with','fonttools','--with','brotli','python','-c',`
from fontTools.ttLib import TTFont
glyphs = TTFont("assets/title.woff2").getBestCmap()
text = open("${file}", encoding="utf-8").read()
missing = "".join(ch for ch in text if ord(ch) not in glyphs)
print(f"标题共 {len(text)} 字，交给系统字体的字有 {missing or '0'}")
`],{stdio:'inherit'})
