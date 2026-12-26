// Build the stock ThreeRT hybrid host in a separate Cargo workspace. Its
// only adaptation is resolving the macOS app's two scripts in Resources,
// allowing Contents/MacOS to contain just one executable.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, cp, mkdir, readFile, readlink, stat, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export async function macHost(sdk) {
  const stage=resolve('.threert/mac-host')
  const cargo=join(stage,'webgpu')
  const src=join(sdk,'webgpu')
  const sample=join(cargo,'sample')
  await mkdir(sample,{recursive:true})
  for (const part of ['runtime','gpu','renderer']) {
    const p=join(stage,part), source=join(sdk,part)
    await stat(source)
    const prev=await readlink(p).catch(e=>{if(e.code!=='ENOENT') throw e})
    if (!prev) await symlink(source,p)
    else assert.equal(prev,source,'本地构建目录关联了另一个 SDK')
  }
  for (const file of ['Cargo.toml','Cargo.lock','sample/Cargo.toml']) await copyFile(join(src,file),join(cargo,file))
  const original=join(src,'sample/src/main.rs')
  for (const dir of ['src','sample/src']) await cp(join(src,dir),join(cargo,dir),{
    recursive:true, preserveTimestamps:true, filter:path=>path!==original,
  })
  const file=join(sample,'src/main.rs')
  const rust=await readFile(original,'utf8')
  const lookup='let adjacent = std::env::current_exe().unwrap().with_file_name(name);'
  assert.ok(rust.includes(lookup),'此打包脚本需要 README 中的 ThreeRT 版本')
  const appSource=rust.replace(lookup,`let executable = std::env::current_exe().unwrap();
        let resources = executable.parent().unwrap().parent().unwrap().join("Resources");
        let adjacent = resources.join(name);`)
  if (await readFile(file,'utf8').catch(()=>null)!==appSource) await writeFile(file,appSource)
  const target=join(stage,'target')
  execFileSync('cargo',['build','--locked','--release','-p','threert-webgpu-sample','--features','hybrid,audio,net','--target-dir',target],{cwd:cargo,stdio:'inherit'})
  return join(target,'release/threert-webgpu-sample')
}
