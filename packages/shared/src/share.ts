import type { ResourceLink } from './types/resource'

const appNames: Record<string, string> = {
  quark: '夸克',
  uc: 'UC浏览器',
  xunlei: '迅雷',
  '115': '115生活',
  guangya: '光鸭',
}

export function drivePasteHint(type: string, label: string) {
  return `打开${appNames[type] || label} App 粘贴。`
}

// 读取按字段顺序取首个有效值，只有明确配置 fillKey 的 HTTPS 分享页才允许补码。
type ShareRule = { host: RegExp; readKeys: string[]; fillKey?: string }
const shareRules = new Map<string, ShareRule>([
  [
    'baidu',
    { host: /^(?:pan\.baidu\.(?:com|cn)|yun\.baidu\.com)$/i, readKeys: ['pwd'], fillKey: 'pwd' },
  ],
  ['quark', { host: /^pan\.quark\.cn$/i, readKeys: ['pwd'], fillKey: 'pwd' }],
  ['aliyun', { host: /^(?:www\.)?(?:aliyundrive|alipan)\.com$/i, readKeys: ['pwd'] }],
  ['uc', { host: /^drive\.uc\.cn$/i, readKeys: ['pwd', 'code'], fillKey: 'pwd' }],
  ['xunlei', { host: /^pan\.xunlei\.com$/i, readKeys: ['pwd'], fillKey: 'pwd' }],
  [
    '123',
    {
      host: /^(?:www\.)?123(?:pan\.(?:com|cn)|(?:684|685|865|912|592)\.com)$/i,
      readKeys: ['pwd'],
      fillKey: 'pwd',
    },
  ],
  [
    '115',
    {
      host: /^(?:(?:www\.|m\.)?115\.com|115cdn\.com|115\.cn|anxia\.com)$/i,
      readKeys: ['password'],
      fillKey: 'password',
    },
  ],
])

const validCode = /^[a-zA-Z0-9_-]{4,8}$/

// 先按原始分隔符切分，再将参数名和密码各解码一次。拼接时保留原始字节。
function decodePart(raw: string) {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function parsePart(raw: string) {
  const at = raw.indexOf('=')
  if (at < 0) return { raw, key: '', value: '' }
  return { raw, key: decodePart(raw.slice(0, at)).toLowerCase(), value: raw.slice(at + 1) }
}

function embeddedCode(parts: ReturnType<typeof parsePart>[], keys: string[]) {
  for (const key of keys) {
    for (const part of parts) {
      if (part.key !== key) continue
      const value = decodePart(part.value)
      if (validCode.test(value)) return value
    }
  }
}

/** 链接、分享文案和单独复制必须使用同一份解析结果。 */
export function resolveShareLink(
  type: string,
  link: ResourceLink,
  { fillCode = true }: { fillCode?: boolean } = {},
): ResourceLink {
  const url = link.url.trim()
  const code = link.extractionCode?.trim()
  const original = code ? { url, extractionCode: code } : { url }
  const rule = shareRules.get(type)
  if (!rule) return original
  const match = /^(https?):\/\/([\w.-]+)(?::(\d+))?(\/[^?#\s]*)(\?[^#\s]*)?(#\S*)?$/i.exec(url)
  if (!match) return original
  const [, protocol, host, port, path, query = '', fragment = ''] = match
  const https = protocol.toLowerCase() === 'https'
  if (port && port !== (https ? '443' : '80')) return original
  const knownHost = rule.host.test(host)
  if (!knownHost && !rule.host.test(host.replace(/^www\.(?!www\.)/i, ''))) return original
  // HTTP、显式默认端口及额外的 www 前缀只读取已有密码，不追加接口密码。
  let canFill = fillCode && https && !port && knownHost
  const parts = query.slice(1).split('&').map(parsePart)
  if (type === 'baidu' && /^\/share\/init\/?$/.test(path)) {
    const id = parts.find(({ key }) => key === 'surl')?.value
    if (!id || !/^[\w-]+$/.test(decodePart(id))) return original
    if (id.includes('%')) canFill = false
  } else if (
    !/^\/s\/[\w-]+\/?$/.test(path) &&
    !(type === 'quark' && /^\/g\/[\w-]+\/?$/.test(path)) &&
    !(type === '123' && /^\/s\/[\w-]+\.html\/?$/.test(path))
  )
    return original
  const hashParts = fragment.split(/[#?&]/).map(parsePart)
  const existing = embeddedCode(parts, rule.readKeys) || embeddedCode(hashParts, rule.readKeys)
  if (existing) return { url, extractionCode: existing }
  if (!canFill || !rule.fillKey || !code || !validCode.test(code)) return original

  // 只修改一个空密码参数。签名、非空异常值和未知参数均不猜测。
  if (hashParts.some(({ key }) => /^(?:pwd|password|passcode|code|sign|signature)$/.test(key)))
    return original
  let empty = -1
  for (const [index, part] of parts.entries()) {
    if (!part.raw || /^(?:surl|from|source|utm_\w+|v|x)$/.test(part.key)) continue
    if (empty !== -1 || part.key !== rule.fillKey || part.value !== '') return original
    empty = index
  }
  const base = url.slice(0, url.length - fragment.length - query.length)
  if (empty !== -1) {
    parts[empty].raw += code
    return { url: base + '?' + parts.map((part) => part.raw).join('&') + fragment, extractionCode: code }
  }
  const separator = !query ? '?' : query === '?' || query.endsWith('&') ? '' : '&'
  return { url: base + query + separator + rule.fillKey + '=' + code + fragment, extractionCode: code }
}

// 使用资源类型而非可编辑的展示名，不生成网盘签发的密钥。
export function formatDriveShare(type: string, title: string, link: ResourceLink): string {
  const url = link.url.trim()
  if (!/^https?:\/\//i.test(url) || type === 'magnet') return url
  const name = title.replace(/\s+/g, ' ').trim()
  const code = link.extractionCode?.trim()
  const address = '链接：' + url
  const pin = code ? '提取码：' + code : ''
  const lines = (...parts: string[]) => parts.filter(Boolean).join('\n')
  switch (type) {
    case 'quark':
      return lines(
        `我用夸克网盘给你分享了「${name}」，点击链接或复制整段内容，打开「夸克APP」即可获取。`,
        address,
        pin,
      )
    case 'baidu':
      return lines(`通过网盘分享的文件：${name}`, address, pin, '复制这段内容后打开百度网盘手机App')
    case 'aliyun':
      return lines(`我用阿里云盘分享了「${name}」`, url, pin, '复制这段内容打开「阿里云盘」App 即可获取')
    case 'tianyi':
      return lines(`天翼云盘分享：${name}`, url, code ? '访问码：' + code : '')
    case 'uc':
      return lines(`「${name}」来自UC网盘分享`, url, pin, '复制这段内容打开「UC浏览器」App 即可获取')
    case 'mobile':
      return lines(`我通过中国移动云盘分享了「${name}」`, address, pin)
    case '115':
      return lines(`115生活分享：${name}`, url, code ? '访问码：' + code : '')
    case 'pikpak':
      return lines(`PikPak 分享：${name}`, url, pin)
    case 'xunlei':
      return lines(`迅雷云盘分享：${name}`, address, pin, '复制这段内容后打开「手机迅雷 App」即可获取。')
    case '123':
      return lines(`123云盘分享：${name}`, address, pin)
    case 'guangya':
      return lines(
        `光鸭云盘用户给你分享了：「${name}」`,
        address,
        pin,
        '复制整段内容，打开「光鸭APP」即可获取。',
      )
    default:
      return pin ? url + ' ' + pin : url
  }
}
