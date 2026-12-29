import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import ts from 'typescript'

// 本机 HTTP 与临时配对仅允许在开发监听模式使用。
let appid = process.env.WX_APP_ID?.trim()
let base = process.env.WX_API_BASE?.trim().replace(/\/+$/, '')
const dev = process.argv.includes('--dev')
const lan = dev && process.argv.includes('--lan')
const wechat = lan && process.argv.includes('--wechat')
const mock = dev && !wechat && (lan || !base || base === 'http://127.0.0.1:3300/api')
let pair = ''
if (appid && !/^wx[a-zA-Z0-9]{16}$/.test(appid)) throw Error('请核对 WX_APP_ID')
if (mock || wechat) {
  base = 'http://127.0.0.1:3300/api'
  if (lan) {
    try {
      const link = JSON.parse(readFileSync('../../../panmi-server/.panmi-dev/mini-lan.json', 'utf8'))
      if (!/^http:\/\/(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+:3301\/api$/.test(link.base) ||
          new URL(link.base).href !== link.base || !/^[a-f0-9]{64}$/.test(link.token) ||
          !Number.isSafeInteger(link.pid) || link.pid <= 0) throw Error()
      if (wechat) {
        if (!/^wx[a-zA-Z0-9]{16}$/.test(link.appId ?? '')) throw Error()
        appid = link.appId
      } else if (link.appId) throw Error()
      process.kill(link.pid, 0)
      base = link.base
      pair = link.token
    } catch {
      throw Error('请先在同级 panmi-server 运行 npm run dev:api:' + (wechat ? 'wechat' : 'lan') + '，保持窗口打开')
    }
  }
} else if (Boolean(appid) !== Boolean(base)) throw Error('请同时设置 WX_APP_ID 和 WX_API_BASE')
else if (base) {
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
}
const local = mock ? {
  pair, path: '/dev/mini/login', label: '模拟登录', switchLabel: '切换测试身份',
  accounts: JSON.parse(readFileSync('../dev-accounts.json', 'utf8')),
} : null
const dist = 'dist'
const root = join(dist, 'miniprogram')
mkdirSync(root, { recursive: true })
// 保存时只写变更文件，避免开发者工具因工程配置重复写入而整包重载。
const files = new Map()
// 微信宿主不能解析工作区包名。保留 shared 运行时模块的相对目录，类型文件不打包。
const sources = readdirSync('src', { recursive: true }).map((path) => path.replaceAll('\\', '/'))
const sharedRoot = '../shared/src/'
files.set(join(root, 'drive-colors.wxss'), readFileSync(sharedRoot + 'drive-colors.css'))
sources.push(...['index.ts', 'api/client.ts', 'signin.ts', 'share.ts'].map(path => sharedRoot + path))
for (const path of sources) {
  if (path.endsWith('.d.ts') || !/\.(ts|wxml|wxss|json|png)$/.test(path)) continue
  const shared = path.startsWith(sharedRoot)
  const input = shared ? path : join('src', path)
  const target = shared ? 'basic/shared/' + path.slice(sharedRoot.length) : path
  const output = join(root, target.replace(/\.ts$/, '.js'))
  if (!path.endsWith('.ts')) {
    files.set(output, readFileSync(input))
    continue
  }
  const source =
    path === 'config.ts'
      ? 'export const apiBase=' + JSON.stringify(base || '') + '; export const local=' + JSON.stringify(local)
        + '; export const preview=' + JSON.stringify(wechat ? { pair } : null)
      : readFileSync(input, 'utf8')
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  })
  if (diagnostics?.length) {
    throw Error(path + ': ' + ts.flattenDiagnosticMessageText(diagnostics[0].messageText, '\n'))
  }
  const js =
    path === 'basic/api.ts'
      ? outputText.replaceAll('require("@panmi/shared")', 'require("./shared/index")')
      : outputText
  if (js.includes('@panmi/shared')) throw Error('未解析的共享依赖 ' + path)
  files.set(output, js)
}
const generated = [...files.keys()].map(file => relative(root, file))
files.set(
  join(dist, 'project.config.json'),
  JSON.stringify(
    {
      projectname: 'panmi',
      appid: appid || 'touristappid',
      compileType: 'miniprogram',
      miniprogramRoot: 'miniprogram/',
      setting: { urlCheck: !mock && !wechat, es6: true, compileHotReLoad: true },
    },
    null,
    2,
  ),
)
for (const [file, content] of files) {
  if (existsSync(file) && readFileSync(file).equals(Buffer.from(content))) continue
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}
// 仅清理本工具曾生成且源文件已移除的文件，保留开发者工具的私有设置。
const manifest = join('node_modules', '.cache', 'panmi-generated.json')
mkdirSync(dirname(manifest), { recursive: true })
const legacy = join(dist, '.generated.json')
if (existsSync(legacy) && !existsSync(manifest)) writeFileSync(manifest, readFileSync(legacy))
if (existsSync(legacy)) unlinkSync(legacy)
if (existsSync(manifest)) {
  for (const name of JSON.parse(readFileSync(manifest, 'utf8'))) {
    const file = join(root, name)
    if (relative(root, file).startsWith('..') || files.has(file) || !/\.(js|json|wxml|wxss|png)$/.test(name)) continue
    if (existsSync(file)) unlinkSync(file)
  }
}
const record = JSON.stringify(generated)
if (!existsSync(manifest) || readFileSync(manifest, 'utf8') !== record) writeFileSync(manifest, record)
console.log(
  wechat ? '已生成微信真机联调包 · ' + base : mock ? '已生成小程序模拟登录包 · ' + base : base ? '已生成盘觅小程序' : '已生成离线预览，微信登录未配置',
)
