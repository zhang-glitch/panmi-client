import { expect, test } from 'vitest'
import { drivePasteHint, formatDriveShare, resolveShareLink } from '../src/share'

test.each(['aliyundrive.com', 'www.aliyundrive.com', 'alipan.com', 'www.alipan.com'])(
  '阿里云盘 %s 只读已有密码，原地址不变',
  (host) => {
    const base = 'https://' + host + '/s/demo'
    for (const fillCode of [true, false]) {
      for (const suffix of ['?pwd=Ab12', '?sign=test&%70wd=Ab%312#file', '#?pwd=Ab12']) {
        const url = base + suffix
        for (const extractionCode of [undefined, 'B234']) {
          expect(resolveShareLink('aliyun', { url, extractionCode }, { fillCode })).toEqual({
            url,
            extractionCode: 'Ab12',
          })
        }
      }
      for (const suffix of ['', '?pwd=', '?pwd=x', '?code=Ab12']) {
        const link = { url: base + suffix, extractionCode: 'B234' }
        expect(resolveShareLink('aliyun', link, { fillCode })).toEqual(link)
      }
    }
  },
)

test('UC 优先读取查询参数，同一区域的有效 pwd 优先于 code，code 只读', () => {
  const base = 'https://drive.uc.cn/s/demo'
  for (const [suffix, expected] of [
    ['?code=Q1w2&pwd=A123', 'A123'],
    ['?pwd=&code=Q1w2', 'Q1w2'],
    ['?pwd=x&%63ode=Q%31w2#file', 'Q1w2'],
    ['?code=Q1w2#?pwd=A123', 'Q1w2'],
    ['?sign=abc#?CODE=Q1w2', 'Q1w2'],
    ['?code=', 'B234'],
    ['?code=x', 'B234'],
  ]) {
    const url = base + suffix
    for (const fillCode of [true, false]) {
      expect(resolveShareLink('uc', { url, extractionCode: 'B234' }, { fillCode })).toEqual({
        url,
        extractionCode: expected,
      })
    }
  }
})

test.each([
  ['aliyun', 'https://alipan.com.other.test/s/demo?pwd=Ab12'],
  ['aliyun', 'https://alipan.com/login?pwd=Ab12'],
  ['uc', 'https://drive.uc.cn/login?code=Q1w2'],
  ['uc', 'https://alipan.com/s/demo?code=Q1w2'],
  ['quark', 'https://pan.quark.cn/s/demo?code=Q1w2'],
])('不跨域名、路径或网盘类型读取密码 %s %s', (type, url) => {
  expect(resolveShareLink(type, { url })).toEqual({ url })
})

test.each([
  ['baidu', 'pan.baidu.com', 'pwd'],
  ['quark', 'pan.quark.cn', 'pwd'],
  ['uc', 'drive.uc.cn', 'pwd'],
  ['xunlei', 'pan.xunlei.com', 'pwd'],
  ['123', 'www.123pan.com', 'pwd'],
  ['123', '123912.com', 'pwd'],
  ['115', '115.com', 'password'],
  ['115', '115cdn.com', 'password'],
])('%s 只对对应分享地址补码，保留原始参数和片段', (type, host, key) => {
  const base = 'https://' + host + '/s/abc-123'
  const fill = (url: string) => resolveShareLink(type, { url, extractionCode: ' Aa12 ' }).url
  expect(fill(base)).toBe(base + '?' + key + '=Aa12')
  expect(fill(base + '?')).toBe(fill(base))
  expect(fill(base + '?from=a%2Fb#dir')).toBe(base + '?from=a%2Fb&' + key + '=Aa12#dir')
  expect(fill(base + '?from=abc?')).toBe(base + '?from=abc?&' + key + '=Aa12')
  expect(fill(base + '?from=abc&')).toBe(base + '?from=abc&' + key + '=Aa12')
  expect(fill(base + '?' + key + '=')).toBe(fill(base))
  const empty = base + '?from=a%2Fb&' + key + '=&v=1#folder'
  expect(fill(empty)).toBe(empty.replace('=&v', '=Aa12&v'))
  for (const url of [base, empty]) {
    expect(resolveShareLink(type, { url, extractionCode: ' Aa12 ' }, { fillCode: false })).toEqual({
      url,
      extractionCode: 'Aa12',
    })
  }
  const embedded = base + '?' + key + '=Ab%31Z#dir'
  for (const extractionCode of [undefined, 'B234']) {
    const result = resolveShareLink(type, { url: embedded, extractionCode })
    expect(result).toEqual({ url: embedded, extractionCode: 'Ab1Z' })
    expect(resolveShareLink(type, { url: embedded, extractionCode }, { fillCode: false })).toEqual(
      result,
    )
    const text = formatDriveShare(type, '文件', result)
    expect(text).toContain('码：Ab1Z')
    expect(text).not.toContain('B234')
  }
  expect(fill(fill(base))).toBe(fill(base))
  for (const suffix of ['?pwd=other', '?password=other', '?sign=123', '#?pwd=other', '?token=a']) {
    expect(fill(base + suffix)).toBe(base + suffix)
  }
})

test.each([
  ['quark', 'https://pan.quark.cn/g/abc-123'],
  ['123', 'https://www.123pan.com/s/demo-123.html'],
  ['123', 'https://123912.com/s/demo-123.html'],
])('%s 特殊路径识别已有密码、补齐空值且不改写其他参数', (type, base) => {
  const resolve = (suffix: string) =>
    resolveShareLink(type, { url: base + suffix, extractionCode: 'B234' })
  expect(resolve('').url).toBe(base + '?pwd=B234')
  for (const suffix of ['?pwd=A123', '?%70wd=A%3123&sign=abc', '#?%50%57%44=A123']) {
    expect(resolve(suffix)).toEqual({ url: base + suffix, extractionCode: 'A123' })
  }
  expect(resolve('?from=a%2Fb&%70wd=#dir').url).toBe(base + '?from=a%2Fb&%70wd=B234#dir')
  for (const suffix of ['?%70wd=&%73ign=abc', '?%70wd=&pwd=', '?%ZZwd=', '?%2570wd=', '#?%73ign=test']) {
    expect(resolve(suffix).url).toBe(base + suffix)
  }
})

test('密码参数名只解码一次，特殊路径仅对相应网盘生效', () => {
  const url = 'https://pan.baidu.com/s/demo?%70wd=A123'
  expect(resolveShareLink('baidu', { url })).toEqual({ url, extractionCode: 'A123' })
  const empty = 'https://115.com/s/demo?%70ass%77ord=&from=a%26b'
  expect(resolveShareLink('115', { url: empty, extractionCode: 'AB12' }).url).toBe(
    'https://115.com/s/demo?%70ass%77ord=AB12&from=a%26b',
  )
  for (const [type, address] of [
    ['baidu', 'https://pan.baidu.com/g/demo'],
    ['quark', 'https://pan.quark.cn/s/demo.html'],
    ['123', 'https://123912.com/g/demo'],
    ['123', 'https://123912.com/s/demo.html/extra'],
    ['quark', 'https://pan.quark.cn/g/'],
    ['quark', 'https://pan.quark.cn/g/demo?from=x%26pwd%3DA123&token=abc'],
  ]) {
    const link = { url: address, extractionCode: 'B234' }
    expect(resolveShareLink(type, link)).toEqual(link)
  }
})

test.each([
  'http://pan.baidu.com/s/demo?',
  'http://pan.baidu.com:80/s/demo?',
  'https://pan.baidu.com:443/s/demo?',
  'https://www.pan.baidu.com/s/demo?',
  'https://pan.baidu.com/share/init?surl=a%62c&',
])('兼容地址只读取链接密码，不追加或填充密码 %s', (base) => {
  for (const fillCode of [true, false]) {
    const url = base + '%70wd=A%3123#folder'
    for (const extractionCode of [undefined, 'B234']) {
      expect(resolveShareLink('baidu', { url, extractionCode }, { fillCode })).toEqual({
        url,
        extractionCode: 'A123',
      })
    }
    for (const suffix of ['', 'pwd=', 'pwd=bad']) {
      const link = { url: base + suffix, extractionCode: 'B234' }
      expect(resolveShareLink('baidu', link, { fillCode })).toEqual(link)
    }
  }
})

test('不从非默认端口、伪造域名或无效分享页读取密码', () => {
  for (const base of [
    'http://pan.baidu.com:443/s/demo',
    'https://pan.baidu.com:80/s/demo',
    'https://pan.baidu.com:8443/s/demo',
    'https://pan.baidu.com@other.test/s/demo',
    'https://www.pan.baidu.com.other.test/s/demo',
    'https://www.www.123pan.com/s/demo',
    'https://pan.baidu.com/share/init?surl=a%2Fb',
  ]) {
    const link = { url: base + (base.includes('?') ? '&' : '?') + 'pwd=A123', extractionCode: 'B234' }
    expect(resolveShareLink(base.includes('123pan') ? '123' : 'baidu', link)).toEqual(link)
  }
})

test('百度初始化页保留分享 ID，未知或异常地址不添加密码', () => {
  const fill = (url: string, extractionCode?: string) =>
    resolveShareLink('baidu', { url, extractionCode }).url
  const init = 'https://pan.baidu.com/share/init?surl=abc'
  expect(fill(init, 'AB12')).toBe(init + '&pwd=AB12')
  expect(fill(init)).toBe(init)
  expect(fill(init, 'a&b=c')).toBe(init)
  for (const raw of [
    'https://pan.baidu.com/share/init',
    'https://pan.baidu.com.evil.test/s/abc',
    'https://pan.baidu.com@other.test/s/abc',
    'https://pan.quark.cn/s/abc',
    'http://pan.baidu.com/s/abc',
    'https://pan.baidu.com/other',
  ]) {
    expect(fill(raw, 'AB12')).toBe(raw)
  }
  expect(
    resolveShareLink('quark', {
      url: 'https://pan.quark.cn/share/init?surl=abc',
      extractionCode: 'AB12',
    }).url,
  ).toBe('https://pan.quark.cn/share/init?surl=abc')
  for (const type of ['aliyun', 'mobile', 'guangya', 'tianyi', 'pikpak', 'magnet', 'unknown']) {
    expect(resolveShareLink(type, { url: init, extractionCode: 'AB12' }).url).toBe(init)
  }
})

test('签名链接只读，空值与特殊参数不破坏原地址', () => {
  const base = 'https://pan.baidu.com/s/demo'
  const resolve = (suffix: string) =>
    resolveShareLink('baidu', { url: base + suffix, extractionCode: 'B234' })
  for (const suffix of ['?pwd=&sign=test', '?pwd=&pwd=', '?pwd=%xx', '?pwd=12', '?pwd=&token=x']) {
    expect(resolve(suffix)).toEqual({ url: base + suffix, extractionCode: 'B234' })
  }
  for (const suffix of ['?pwd=A123&sign=abc', '?pwd=&pwd=A123', '#?pwd=A123', '?PWD=A123']) {
    expect(resolve(suffix)).toEqual({ url: base + suffix, extractionCode: 'A123' })
  }
  expect(resolve('?from=abc?pwd=A123#frag').url).toBe(base + '?from=abc?pwd=A123&pwd=B234#frag')
  expect(resolveShareLink('baidu', { url: base + '?pwd=' })).toEqual({ url: base + '?pwd=' })
})

test('粘贴提示使用对应 App 名称', () => {
  expect(drivePasteHint('quark', '夸克网盘')).toBe('打开夸克 App 粘贴。')
  expect(drivePasteHint('baidu', '百度网盘')).toBe('打开百度网盘 App 粘贴。')
})

const url = 'https://example.test/s/abc?x=%2F&pwd=1234#folder'
test.each([
  ['quark', '夸克网盘', '提取码'],
  ['baidu', '百度网盘', '提取码'],
  ['aliyun', '阿里云盘', '提取码'],
  ['tianyi', '天翼云盘', '访问码'],
  ['uc', 'UC网盘', '提取码'],
  ['mobile', '中国移动云盘', '提取码'],
  ['115', '115生活', '访问码'],
  ['pikpak', 'PikPak', '提取码'],
  ['xunlei', '手机迅雷', '提取码'],
  ['123', '123云盘', '提取码'],
  ['guangya', '光鸭云盘', '提取码'],
])('%s 分享保留链接、整理标题，按需附码', (type, brand, label) => {
  const text = formatDriveShare(type, ' 星空\n摄影 ', { url: ' ' + url + ' ', extractionCode: ' Aa12 ' })
  expect(text).toContain(brand)
  expect(text).toContain('星空 摄影')
  expect(text.split(url)).toHaveLength(2)
  expect(text.split('\n')).toContain(label + '：Aa12')
  const open = formatDriveShare(type, '星空 摄影', { url })
  expect(open).toBe(text.replace('\n' + label + '：Aa12', ''))
})

test('磁力链接保持原样，未知网盘退回通用格式', () => {
  const magnet = 'magnet:?xt=urn:btih:example&dn=abc'
  expect(formatDriveShare('magnet', '文件', { url: magnet })).toBe(magnet)
  expect(formatDriveShare('magnet', '文件', { url })).toBe(url)
  expect(formatDriveShare('other', '文件', { url })).toBe(url)
  expect(formatDriveShare('other', '文件', { url, extractionCode: 'AB12' })).toBe(url + ' 提取码：AB12')
})
