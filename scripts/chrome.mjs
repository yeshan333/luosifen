import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
export function headless() {
  const executablePath = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    chromium.executablePath()
  ].find(path=>path && existsSync(path))
  if (!executablePath) throw new Error('请设置 CHROME_BIN，指向可用的 Chrome 或 Chromium 可执行文件')
  return chromium.launch({executablePath,headless:true})
}
