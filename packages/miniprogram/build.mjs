import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'

// 只写入公开 AppID 和 HTTPS API 地址。未配置时生成可导入的离线预览，绝不生成假登录结果。
const appid = process.env.WX_APP_ID?.trim()
const base = process.env.WX_API_BASE?.trim().replace(/\/+$/, '')
if (Boolean(appid) !== Boolean(base)) throw Error('请同时设置 WX_APP_ID 和 WX_API_BASE')
if (base) {
  const url = new URL(base)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith('/api')
  )
    throw Error('WX_API_BASE 需为以 /api 结尾的 HTTPS 地址')
  if (!/^wx[a-zA-Z0-9]{16}$/.test(appid)) throw Error('请核对 WX_APP_ID')
}
const root = 'dist/miniprogram'
mkdirSync(root, { recursive: true })
for (const path of readdirSync('src', { recursive: true })) {
  if (path.endsWith('.d.ts') || !/\.(ts|wxml|wxss|json)$/.test(path)) continue
  const input = join('src', path)
  const output = join(root, path.replace(/\.ts$/, '.js'))
  mkdirSync(dirname(output), { recursive: true })
  if (!path.endsWith('.ts')) {
    copyFileSync(input, output)
    continue
  }
  const source =
    path === 'config.ts'
      ? 'export const apiBase=' + JSON.stringify(base || '')
      : readFileSync(input, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  })
  writeFileSync(output, outputText)
}
writeFileSync(
  'dist/project.config.json',
  JSON.stringify(
    {
      projectname: 'panmi',
      appid: appid || 'touristappid',
      compileType: 'miniprogram',
      miniprogramRoot: 'miniprogram/',
      setting: { urlCheck: true, es6: true },
    },
    null,
    2,
  ),
)
console.log(base ? '已生成微信扫码确认包' : '已生成离线预览，微信登录未配置')
