import { spawnSync } from 'node:child_process'
import { watch, watchFile } from 'node:fs'

let timer
if (process.send) process.once('disconnect', () => process.exit())

// 监听源目录而非单个文件，兼容编辑器先写临时文件再重命名的保存方式。
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(build, 150)
}

function build() {
  const result = spawnSync(process.execPath, ['build.mjs', '--dev', ...process.argv.slice(2)], { stdio: 'inherit' })
  if (result.status !== 0) console.error('小程序生成失败，修复并保存后将自动重试')
}

watch('src', { recursive: true }, schedule)
watch('../shared/src', { recursive: true }, schedule)
if (process.argv.includes('--lan')) {
  watchFile('../../../panmi-server/.panmi-dev/mini-lan.json', { interval: 1000 }, schedule)
}
console.log('正在监听小程序源码，请在微信开发者工具中导入', 'dist')
build()
