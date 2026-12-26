import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { homedir } from 'node:os'

const checkout = resolve(process.env.THREERT_ROOT || '.tools/ThreeRT')
const cli = resolve(checkout, 'cli/threert.ts')
const [bin, args] = existsSync(cli) ? [process.execPath, [cli]] : ['threert', []]
const commands = process.argv.slice(2)
const env = { ...process.env }
// Keep Cargo's panic locations useful without embedding the packager's
// account name. Encoded flags also work when the SDK path contains spaces.
if (commands[0] === 'build' && commands[1] === 'desktop' && commands.includes('--release')) {
  const flags = env.CARGO_ENCODED_RUSTFLAGS?.split('\x1f') ?? env.RUSTFLAGS?.trim().split(/\s+/).filter(Boolean) ?? []
  flags.push('--remap-path-prefix=' + homedir() + '=/build', '--remap-path-prefix=' + checkout + '=/ThreeRT')
  env.CARGO_ENCODED_RUSTFLAGS = flags.join('\x1f')
}
const result = spawnSync(bin, [...args, ...commands], { stdio: 'inherit', env })
if (result.error) console.error('请按 README 准备 ThreeRT CLI。', result.error.message)
process.exitCode = result.status ?? 1
