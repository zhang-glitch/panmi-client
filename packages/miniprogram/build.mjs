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
const basic = process.argv.includes('--basic')
const dist = basic ? 'dist-basic' : 'dist'
const root = join(dist, 'miniprogram')
mkdirSync(root, { recursive: true })
// 扫码包不携带基础版页面。微信宿主不能解析工作区包名，只转译 shared 的无依赖请求模块。
const sources = readdirSync('src', { recursive: true }).map((path) => path.replaceAll('\\', '/'))
if (basic) sources.push('../shared/src/api/client.ts')
for (const path of sources) {
  if (!basic && path.startsWith('basic/')) continue
  if (basic && path === 'app.json') continue
  if (path.endsWith('.d.ts') || !/\.(ts|wxml|wxss|json)$/.test(path)) continue
  const shared = path === '../shared/src/api/client.ts'
  const input = shared ? path : join('src', path)
  const target = shared ? 'basic/client.ts' : path.replace(/^basic\/app\./, 'app.')
  const output = join(root, target.replace(/\.ts$/, '.js'))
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
  const js =
    path === 'basic/api.ts'
      ? outputText.replaceAll('require("@panmi/shared")', 'require("./client")')
      : outputText
  if (js.includes('@panmi/shared')) throw Error('未解析的共享依赖 ' + path)
  writeFileSync(output, js)
}
writeFileSync(
  join(dist, 'project.config.json'),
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
console.log(
  base ? (basic ? '已生成小程序基础版' : '已生成微信扫码确认包') : '已生成离线预览，微信登录未配置',
)
