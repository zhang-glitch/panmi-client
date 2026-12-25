// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi, beforeEach } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { stubScan } from '../../mocks/scan'
import ResourceAccess from '@/views/portal/resource/components/ResourceAccess.vue'
import ReportDialog from '@/views/portal/resource/components/ReportDialog.vue'
import UnlockGate from '@/views/portal/resource/components/UnlockGate.vue'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'

setupWeb()
beforeEach(stubDialogs)
const source = { resourceId: 'a', drive: '夸克网盘', driveType: 'quark', title: '星空摄影指南' }
test('登录和查看积分不触发解锁，说明展示本次消耗，点击立即解锁直接提交', async () => {
  const gate = mount(UnlockGate, { props: { signedIn: false, busy: false, cost: 3, changed: true } })
  expect(gate.get('[role=status]').text()).toContain('所需积分已变化')
  expect(gate.text()).toContain('本次解锁需 3 积分')
  await gate.get('.resource-actions .primary').trigger('click')
  expect(gate.emitted('login')).toHaveLength(1)
  mockHttp().reply({ balance: 4, signedToday: true })
  await gate.setProps({ signedIn: true })
  await flushPromises()
  await gate.get('.resource-actions .quiet').trigger('click')
  expect(gate.emitted('points')).toHaveLength(1)
  expect(gate.emitted('unlock')).toBeUndefined()
  expect(gate.get('#unlock-terms').text()).toContain('当前 4 积分')
  expect(gate.get('#unlock-terms').text()).toContain('本次解锁需 3 积分')
  expect(gate.get('.primary').text()).toBe('立即解锁')
  await gate.get('.resource-actions .primary').trigger('click')
  expect(gate.emitted('unlock')).toHaveLength(1)
})
test('链接和提取码独立复制，拒绝权限时提示手动复制，非网页地址无跳转', async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const link = { url: 'https://example.test', extractionCode: 'demo' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'pending' } })
  expect(view.get('a').attributes('href')).toBe(link.url)
  const buttons = view.findAll('.quiet:not(.scan-save)')
  await buttons[0].trigger('click')
  await flushPromises()
  expect(view.get('[role=status]').text()).toBe('已复制')
  await buttons[1].trigger('click')
  await flushPromises()
  expect(writeText.mock.calls).toEqual([[link.url], ['demo']])
  expect(view.get('[role=status]').text()).toContain('手动复制')
  await buttons[1].trigger('click')
  await flushPromises()
  expect(buttons[1].text()).toContain('已复制')
  await view.setProps({ link: { url: 'other:example' } })
  expect(view.find('a').exists()).toBe(false)
  expect(view.find('.scan-save').exists()).toBe(false)
  expect(view.findAll('.quiet')).toHaveLength(1)
})

test('默认隐藏地址，手动复制链接或提取码时全选对应原文，返回后收起并还焦', async () => {
  const writeText = vi.fn().mockRejectedValue(Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const url = 'https://example.test/share?x=%2F&文档='.padEnd(1600, 'a') + '#anchor'
  const link = { url: '  ' + url + '  ', extractionCode: 'Ab12Cd34' }
  const view = mount(ResourceAccess, {
    props: { ...source, link, status: 'none' },
    attachTo: document.body,
  })
  expect(view.text()).not.toContain(url)
  expect(view.find('.manual-copy').exists()).toBe(false)
  for (const [i, value] of [url, link.extractionCode].entries()) {
    const button = view.findAll('.resource-actions .quiet:not(.scan-save)')[i]
    await button.trigger('click')
    await flushPromises()
    const field = view.get('.manual-copy input').element as HTMLInputElement
    expect(field.value).toBe(value)
    expect(field.value.slice(field.selectionStart!, field.selectionEnd!)).toBe(value)
    expect(document.activeElement).toBe(field)
    await view.get('.manual-head button').trigger('click')
    expect(view.find('.manual-copy').exists()).toBe(false)
    expect(document.activeElement).toBe(button.element)
  }
  await view.get('.resource-actions .quiet:not(.scan-save)').trigger('click')
  await flushPromises()
  await view.setProps({ link: { url: 'magnet:?xt=next' } })
  expect(view.find('.manual-copy').exists()).toBe(false)
  expect(view.text()).not.toContain('magnet:')
  expect(writeText.mock.calls).toEqual([[url], [link.extractionCode], [url]])
})

test('浏览器缺少剪贴板接口时，再次点击同一按钮仍会全选并还焦到输入框', async () => {
  vi.stubGlobal('navigator', {})
  const link = { url: 'https://example.test/share' }
  const view = mount(ResourceAccess, {
    props: { ...source, link, status: 'none' },
    attachTo: document.body,
  })
  const button = view.get<HTMLButtonElement>('.resource-actions .quiet:not(.scan-save)')
  for (let i = 0; i < 2; i++) {
    button.element.focus()
    await button.trigger('click')
    await flushPromises()
    const field = view.get<HTMLInputElement>('.manual-copy input').element
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, link.url.length])
    field.setSelectionRange(0, 0)
  }
})

test('异步接口缺失或被拒时改用旧接口直接复制，弹窗内不离开弹窗，旧接口失败才手动复制', async () => {
  const fields: { host: Element | null; value: string }[] = []
  const execCommand = vi.fn(() => {
    const field = document.activeElement as HTMLTextAreaElement
    fields.push({ host: field.parentElement, value: field.value })
    return true
  })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
  try {
    const url = 'https://example.test/s/demo'
    const writeText = vi.fn().mockRejectedValue(Error())
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const view = mount(ResourceAccess, {
      props: { ...source, link: { url, extractionCode: 'A123' }, status: 'none' },
      attachTo: document.body,
    })
    const button = view.get('.resource-actions .quiet:not(.scan-save)')
    await button.trigger('click')
    await flushPromises()
    expect(button.text()).toContain('已复制')
    expect(fields).toEqual([{ host: document.body, value: url }])
    expect(document.querySelector('textarea')).toBeNull()
    expect(document.activeElement).toBe(document.body)
    vi.stubGlobal('navigator', {})
    stubScan()
    const dialog = await openScan(view)
    await dialog.get('.scan-password').trigger('click')
    await flushPromises()
    expect(dialog.get('.scan-password').text()).toBe('已复制')
    expect(dialog.get('.scan-password').attributes('aria-label')).toBe('已复制提取码')
    expect(fields[1]).toEqual({ host: dialog.element, value: 'A123' })
    expect(dialog.find('input').exists()).toBe(false)
    expect(writeText).toHaveBeenCalledOnce()
    execCommand.mockReturnValueOnce(false)
    await dialog.get('.scan-password').trigger('click')
    await flushPromises()
    expect(dialog.get('input').element.value).toBe('A123')
    await dialog.get('.manual-head button').trigger('click')
    execCommand.mockImplementationOnce(() => {
      throw Error('blocked')
    })
    await dialog.get('.scan-password').trigger('click')
    await flushPromises()
    expect(dialog.get('input').element.value).toBe('A123')
  } finally {
    Reflect.deleteProperty(document, 'execCommand')
  }
})

async function openScan(view: ReturnType<typeof mount>) {
  await view.get('.scan-save').trigger('click')
  return view.get('dialog.save-qr')
}

test.each([
  ['aliyun', 'https://www.aliyundrive.com/s/demo?pwd=Ab12', 'B234', 'Ab12'],
  ['aliyun', 'https://alipan.com/s/demo?pwd=Ab12', undefined, 'Ab12'],
  ['uc', 'https://drive.uc.cn/s/a?code=Q1w2', 'B234', 'Q1w2'],
  ['uc', 'https://drive.uc.cn/s/a?code=Q1w2', undefined, 'Q1w2'],
  ['quark', 'https://pan.quark.cn/g/demo?%70wd=A%3123#folder', 'B234', 'A123'],
  ['quark', 'http://pan.quark.cn/s/demo?pwd=A123', 'B234', 'A123'],
  ['quark', 'https://pan.quark.cn:443/s/demo?pwd=A123', 'B234', 'A123'],
  ['quark', 'https://pan.quark.cn/s/demo?pwd=A123', undefined, 'A123'],
  ['quark', 'https://pan.quark.cn/s/demo?pwd=&from=a%2Fb#doc', 'B234', 'B234'],
  ['quark', 'https://pan.quark.cn/s/demo', 'B234', 'B234'],
] as const)(
  '桌面端详情和扫码弹窗统一提取码，地址保持不变 %s',
  async (driveType, url, extractionCode, expected) => {
    const { worker } = stubScan()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const link = { url, extractionCode }
    const view = mount(ResourceAccess, { props: { ...source, driveType, link, status: 'none' } })
    expect(view.get('a').attributes('href')).toBe(url)
    expect(view.find('.copy-options').exists()).toBe(false)
    await view.get('.resource-actions .quiet:not(.scan-save)').trigger('click')
    await view.get('.code-copy').trigger('click')
    const dialog = await openScan(view)
    expect(worker.postMessage).toHaveBeenCalledWith(new TextEncoder().encode(url))
    expect(dialog.text()).not.toContain(expected)
    await dialog.get('.copy-link').trigger('click')
    await dialog.get('.scan-password').trigger('click')
    expect(writeText.mock.calls).toEqual([[url], [expected], [url], [expected]])
  },
)

test('同一地址的提取码更新后清除手动复制内容，不重新生成二维码', async () => {
  const { worker } = stubScan()
  vi.stubGlobal('navigator', {})
  const url = 'https://pan.quark.cn/s/demo'
  const link = { url, extractionCode: 'A123' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  const dialog = await openScan(view)
  await dialog.get('.scan-password').trigger('click')
  await flushPromises()
  expect(dialog.get<HTMLInputElement>('input').element.value).toBe('A123')
  await view.setProps({ link: { url, extractionCode: 'B234' } })
  expect(dialog.find('input').exists()).toBe(false)
  expect(dialog.text()).not.toContain('B234')
  expect(worker.postMessage).toHaveBeenCalledOnce()
})

test('打开、复制与扫码使用同一个清理后的完整链接，放大不重新编码', async () => {
  const { worker } = stubScan()
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const url = 'https://example.test/s/a?x=%2F&y=文档#abc'
  const link = { url: '  ' + url + '\n', extractionCode: 'a1b2' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  expect(view.get('a').attributes('href')).toBe(url)
  expect(worker.postMessage).not.toHaveBeenCalled()
  expect(view.find('.save-qr').exists()).toBe(false)
  const dialog = await openScan(view)
  expect(worker.postMessage).toHaveBeenCalledWith(new TextEncoder().encode(url))
  expect(dialog.text()).toContain('正在生成')
  worker.onmessage({ data: {} })
  await flushPromises()
  expect(dialog.element.hasAttribute('open')).toBe(true)
  expect(dialog.text()).toContain(source.title)
  expect(dialog.get('canvas').attributes('aria-label')).toContain(source.drive)
  const frame = dialog.get('.scan-frame')
  await frame.trigger('click')
  expect(frame.attributes('aria-label')).toBe('缩小二维码')
  await frame.trigger('click')
  expect(frame.attributes('aria-label')).toBe('放大二维码')
  expect(worker.postMessage).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
  const copy = dialog.get('.scan-password')
  await copy.trigger('click')
  await flushPromises()
  expect(dialog.get('[role=status]').text()).toContain('手动复制')
  expect(dialog.get('input').element.value).toBe('a1b2')
  await dialog.get('.manual-head button').trigger('click')
  expect(dialog.find('input').exists()).toBe(false)
  await copy.trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith('a1b2')
  expect(copy.attributes('aria-label')).toBe('已复制提取码')
  await dialog.get('.copy-link').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith(url)
  expect(dialog.get('.copy-link').text()).toBe('已复制链接')
  await dialog.get('.plain').trigger('click')
  expect(dialog.element.hasAttribute('open')).toBe(false)
  await dialog.trigger('close')
  expect(view.find('.save-qr').exists()).toBe(false)
  await view.get('.quiet:not(.scan-save)').trigger('click')
  expect(writeText).toHaveBeenLastCalledWith(url)
})

test('绘制失败或链接超长时提供复制与手选，无提取码时省略对应区域', async () => {
  const { worker, paint } = stubScan()
  paint.mockImplementationOnce(() => {
    throw Error('canvas disabled')
  })
  const writeText = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const url = 'https://example.test/file'.padEnd(1024, 'a')
  const view = mount(ResourceAccess, { props: { ...source, link: { url }, status: 'none' } })
  const dialog = await openScan(view)
  worker.onmessage({ data: {} })
  await flushPromises()
  expect(dialog.classes()).toContain('wide')
  vi.stubGlobal('innerWidth', 721)
  vi.stubGlobal('innerHeight', 550)
  window.dispatchEvent(new Event('resize'))
  await flushPromises()
  expect(dialog.attributes('style')).toContain('387px')
  expect(dialog.find('.zoom').exists()).toBe(false)
  vi.stubGlobal('innerHeight', 390)
  window.dispatchEvent(new Event('resize'))
  await flushPromises()
  expect(dialog.attributes('style')).toContain('258px')
  vi.stubGlobal('devicePixelRatio', 1.25)
  window.dispatchEvent(new Event('resize'))
  await flushPromises()
  // 横屏的 129 格需要 387 个物理像素，按 125% 换算回 CSS 宽度。
  const side = Number.parseFloat((dialog.element as HTMLElement).style.getPropertyValue('--side'))
  expect(side * 1.25).toBeCloseTo(387)
  expect(dialog.get('.scan-frame').attributes('aria-label')).toBe('夸克网盘分享二维码')
  expect(dialog.find('.scan-password').exists()).toBe(false)
  expect(dialog.get('[role=alert]').text()).toContain('显示失败')
  await dialog.get('.copy-link').trigger('click')
  await flushPromises()
  const field = dialog.get('input')
  expect(field.element.value).toBe(url)
  expect(field.element.selectionStart).toBe(0)
  expect(field.element.selectionEnd).toBe(url.length)
  await field.trigger('click')
  await dialog.get('.manual-head button').trigger('click')
  expect(dialog.find('input').exists()).toBe(false)
  await dialog.trigger('click')
  expect(dialog.element.hasAttribute('open')).toBe(false)
  await dialog.trigger('close')
  const long = url + 'x'.repeat(4000)
  await view.setProps({ link: { url: long } })
  await openScan(view)
  expect(view.get('.save-qr [role=alert]').text()).toContain('链接较长')
  await view.get('.save-qr .copy-link').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith(long)
  expect(view.get('.save-qr .copy-link').text()).toBe('已复制链接')
  await view.setProps({ link: { url: 'https://example.test/file' + '文'.repeat(340) } })
  expect(view.get('.save-qr [role=alert]').text()).toContain('链接较长')
  expect(worker.postMessage).toHaveBeenCalledOnce()
})

test('切到窄屏立即取消编码，焦点转到打开网盘，卸载时移除监听', async () => {
  const { narrow, worker } = stubScan()
  const remove = vi.spyOn(narrow, 'removeEventListener')
  const link = { url: 'https://example.test/file' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  const focus = vi.spyOn(view.get('a').element, 'focus')
  await openScan(view)
  Object.assign(narrow, { matches: true })
  narrow.dispatchEvent(new Event('change'))
  await flushPromises()
  expect(view.find('.save-qr').exists()).toBe(false)
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(focus).toHaveBeenCalledOnce()
  Object.assign(narrow, { matches: false })
  narrow.dispatchEvent(new Event('change'))
  await flushPromises()
  expect(view.find('.plain-copy').exists()).toBe(false)
  expect(view.get('a').text()).toContain('打开网盘')
  expect(focus).toHaveBeenCalledOnce()
  view.unmount()
  expect(remove).toHaveBeenCalledOnce()
})

test('手机可以复制多行分享内容或仅复制链接，手动复制保留换行', async () => {
  Object.assign(stubScan().narrow, { matches: true })
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const link = { url: 'https://example.test/s/123?a=%2F#x', extractionCode: 'ABC1' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  expect(view.get('a').text()).toContain('打开夸克网盘')
  const share = view.get('.resource-actions .quiet:not(.scan-save)')
  expect(share.text()).toContain('复制口令')
  expect(view.get('.share-guide').text()).toBe('打不开？点「复制口令」，打开夸克 App 粘贴。')
  await share.trigger('click')
  await flushPromises()
  const text = writeText.mock.calls[0][0]
  expect(text).toContain('夸克网盘给你分享了「星空摄影指南」')
  expect(text).toContain('\n链接：' + link.url + '\n提取码：ABC1')
  expect(view.get('.share-guide').text()).toBe('已复制，请打开夸克 App 粘贴。')
  expect(view.text()).not.toContain('ABC1')
  expect(view.find('.code-copy').exists()).toBe(false)
  await view.get('.plain-copy').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith(link.url)
  expect(view.get('.share-guide').text()).toContain('浏览器')
  await view.get('.pin-copy').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith('ABC1')
  expect(view.get('.share-guide').text()).toContain('提取码已复制')
  writeText.mockRejectedValueOnce(Error())
  await share.trigger('click')
  await flushPromises()
  expect(view.get<HTMLTextAreaElement>('.manual-copy textarea').element.value).toBe(text)
  writeText.mockRejectedValueOnce(Error())
  await view.get('.plain-copy').trigger('click')
  await flushPromises()
  expect(view.get<HTMLInputElement>('.manual-copy input').element.value).toBe(link.url)
  await view.get('.manual-head button').trigger('click')
  await view.setProps({ driveType: 'baidu', drive: '百度网盘' })
  expect(view.get('.share-guide').text()).toContain('打开百度网盘 App 粘贴')
  await view.setProps({ link: { url: 'magnet:?xt=test' } })
  expect(view.find('.plain-copy').exists()).toBe(false)
  expect(view.find('a').exists()).toBe(false)
  expect(view.get('.share-guide').text()).toContain('下载工具')
})

test.each([
  ['aliyun', 'https://www.aliyundrive.com/s/demo', '?pwd=Ab12', '?pwd=Ab12', 'Ab12'],
  ['aliyun', 'https://alipan.com/s/demo', '?pwd=Ab12', '?pwd=Ab12', 'Ab12', 'no-api'],
  ['aliyun', 'https://alipan.com/s/demo', '', '', 'B234'],
  ['uc', 'https://drive.uc.cn/s/a', '?code=Q1w2', '?code=Q1w2', 'Q1w2'],
  ['uc', 'https://drive.uc.cn/s/a', '?%63ode=Q1w2', '?%63ode=Q1w2', 'Q1w2', 'no-api'],
  ['uc', 'https://drive.uc.cn/s/a', '', '?pwd=B234', 'B234'],
  ['quark', 'https://pan.quark.cn/s/demo', '?pwd=A123', '?pwd=A123', 'A123'],
  ['baidu', 'http://pan.baidu.com/s/demo', '?pwd=A123', '?pwd=A123', 'A123'],
  ['baidu', 'https://pan.baidu.com:443/s/demo', '?pwd=A123', '?pwd=A123', 'A123'],
  ['baidu', 'http://pan.baidu.com/s/demo', '?pwd=', '?pwd=', 'B234'],
  ['quark', 'https://pan.quark.cn/s/demo', '?pwd=&from=a%2Fb#doc', '?pwd=B234&from=a%2Fb#doc', 'B234'],
  ['quark', 'https://pan.quark.cn/s/demo', '?from=abc?#doc', '?from=abc?&pwd=B234#doc', 'B234'],
  ['quark', 'https://pan.quark.cn/g/demo', '?%70wd=A123', '?%70wd=A123', 'A123'],
  ['123', 'https://www.123pan.com/s/demo.html', '?%70wd=#doc', '?%70wd=B234#doc', 'B234'],
])(
  '手机端打开、复制口令、链接与提取码保持一致 %s %s%s',
  async (driveType, base, suffix, expected, pin, mode?: string) => {
    Object.assign(stubScan().narrow, { matches: true })
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const extractionCode = mode === 'no-api' ? undefined : 'B234'
    const link = { url: base + suffix, extractionCode }
    const view = mount(ResourceAccess, { props: { ...source, driveType, link, status: 'none' } })
    expect(view.get('a').attributes('href')).toBe(base + expected)
    for (const selector of ['.resource-actions .quiet:not(.scan-save)', '.plain-copy', '.pin-copy']) {
      await view.get(selector).trigger('click')
      await flushPromises()
    }
    expect(writeText.mock.calls).toEqual([
      [
        expect.stringContaining(
          (driveType === 'uc' || driveType === 'aliyun' ? '\n' : '\n链接：') +
            base +
            expected +
            '\n提取码：' +
            pin,
        ),
      ],
      [base + expected],
      [pin],
    ])
    expect(link.url).toBe(base + suffix)
    expect(link.extractionCode).toBe(extractionCode)
  },
)

test('手机磁力地址与密码独立复制，失败可单独选中密码', async () => {
  Object.assign(stubScan().narrow, { matches: true })
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const link = { url: 'magnet:?xt=urn:btih:abc&dn=demo', extractionCode: 'test9' }
  const view = mount(ResourceAccess, { props: { ...source, driveType: 'magnet', link, status: 'none' } })
  expect(view.get('.code-copy').text()).toContain('复制密码')
  await view.get('.primary').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith(link.url)
  await view.get('.code-copy').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenLastCalledWith('test9')
  expect(view.get('.share-guide').text()).toContain('密码已复制')
  writeText.mockRejectedValueOnce(Error())
  await view.get('.code-copy').trigger('click')
  await flushPromises()
  expect(view.get<HTMLInputElement>('[aria-label="密码"]').element.value).toBe('test9')
  await view.setProps({ link: { url: link.url } })
  expect(view.find('.manual-copy').exists()).toBe(false)
  expect(view.find('.code-copy').exists()).toBe(false)
})

test('浏览器禁止后台线程时保留复制入口', async () => {
  stubScan()
  vi.stubGlobal('Worker', undefined)
  const link = { url: 'https://example.test/file' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  const dialog = await openScan(view)
  expect(dialog.get('[role=alert]').text()).toContain('生成失败')
  expect(dialog.get('.copy-link').text()).toBe('复制链接')
})

test.each(['error', 'timeout'])('编码 %s 时终止后台任务并保留提取码和链接', async (reason) => {
  const { worker } = stubScan()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const link = { url: 'https://example.test/'.padEnd(1024, 'a'), extractionCode: '7531' }
  const view = mount(ResourceAccess, { props: { ...source, link, status: 'none' } })
  const dialog = await openScan(view)
  expect(worker.postMessage).toHaveBeenCalledWith(new TextEncoder().encode(link.url))
  if (reason === 'timeout') vi.advanceTimersByTime(8000)
  else worker.onerror()
  await flushPromises()
  expect(dialog.get('.scan-password').text()).toBe('复制提取码')
  expect(dialog.get('.copy-link').text()).toBe('复制链接')
  expect(dialog.get('[role=alert]').text()).toContain(reason === 'timeout' ? '加载超时' : '生成失败')
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

test('举报失败保留键，换原因后更新键，忙碌和成功时禁止再提交', async () => {
  const { reply, request, fetchMock } = mockHttp()
  const view = mount(ReportDialog, { props: { status: 'none', resourceId: 'a' } })
  await view.get('button').trigger('click')
  expect(view.get('dialog').element.open).toBe(true)
  await view.get('dialog button[type=button]').trigger('click')
  await view.get('button').trigger('click')
  await view.get('dialog .buttonrow button').trigger('click')
  expect(view.get('dialog').element.open).toBe(false)
  await view.get('button').trigger('click')
  const form = view.get('form')
  reply({ message: '失败' }, 503)
  reply({}, 503)
  await form.trigger('submit')
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('失败')
  await form.trigger('submit')
  await flushPromises()
  expect(request(0).key).toBe(request(1).key)
  await view.get('input[value=other]').setValue()
  await view.get('textarea').setValue('  ')
  await form.trigger('submit')
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await view.get('textarea').setValue(' 说明 ')
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await form.trigger('submit')
  await form.trigger('submit')
  const event = new Event('cancel', { cancelable: true })
  view.get('dialog').element.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  expect(request(2).body).toEqual({ reason: 'other', description: '说明' })
  expect(request(2).key).not.toBe(request(0).key)
  slow.reply({})
  await flushPromises()
  await form.trigger('submit')
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(view.get('small').text()).toContain('待处理')
})

test.each(['pending', 'resolved', 'ignored'] as const)('已有举报 %s 隐藏入口', (status) => {
  const view = mount(ReportDialog, { props: { resourceId: 'file', status } })
  expect(view.get('small').text()).toBe(status === 'pending' ? '已举报，待处理' : '举报已处理')
})

test('余额失败重读，余额不足只能赚分，零分报价点击一次直接解锁', async () => {
  const { reply } = mockHttp()
  reply({ message: '读取失败' }, 503)
  const view = mount(UnlockGate, { props: { signedIn: true, cost: 1, busy: false, changed: false } })
  await flushPromises()
  expect(view.get('[role=alert]').text()).toBe('读取失败')
  reply({ balance: 0, signedToday: true })
  await view.get('.quiet').trigger('click')
  await flushPromises()
  expect(view.get('.resource-actions').text()).toBe('去赚积分')
  await view.get('.resource-actions button').trigger('click')
  expect(view.emitted('points')).toHaveLength(1)
  await view.setProps({ cost: 0 })
  expect(view.text()).toContain('本次解锁不扣积分')
  expect(view.get('.resource-actions .primary').text()).toBe('免费解锁')
  expect(view.emitted('unlock')).toBeUndefined()
  await view.get('.resource-actions .primary').trigger('click')
  expect(view.emitted('unlock')).toHaveLength(1)
})
test.each([200, 503])('身份失效时放弃仍在路上的余额响应 %i', async (status) => {
  const { fetchMock, request } = mockHttp()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const view = mount(UnlockGate, { props: { signedIn: true, cost: 1, busy: false, changed: false } })
  await view.setProps({ signedIn: false })
  slow.reply({ balance: 9 }, status)
  await flushPromises()
  expect(request(0).signal?.aborted).toBe(true)
  expect(view.text()).not.toContain('当前 9')
  expect(view.find('[role=alert]').exists()).toBe(false)
})
test('其他窗口已举报，通知详情刷新服务端处理状态', async () => {
  mockHttp().reply({ code: 'REPORT_EXISTS' }, 409)
  const view = mount(ResourceAccess, {
    props: { ...source, status: 'none', link: { url: 'https://example.test' } },
  })
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(view.emitted('refresh')).toHaveLength(1)
})

test('读取报价对应的余额时登录过期，重新唤起登录', async () => {
  mockHttp().reply({ code: 'LOGIN_REQUIRED' }, 401)
  mount(UnlockGate, { props: { signedIn: true, cost: 1, busy: false, changed: false } })
  await flushPromises()
  expect(useSessionStore().login).toBe(true)
})

test('读取余额时禁用解锁，更新报价不自动提交，请求中再次点击无效', async () => {
  mockHttp().reply({ balance: 10, signedToday: true })
  const gate = mount(UnlockGate, { props: { signedIn: true, busy: false, cost: 3, changed: false } })
  expect(gate.get('.primary').attributes('disabled')).toBeDefined()
  await flushPromises()
  await gate.setProps({ cost: 5, changed: true })
  expect(gate.get('#unlock-terms').text()).toContain('本次解锁需 5 积分')
  expect(gate.emitted('unlock')).toBeUndefined()
  await gate.setProps({ busy: true })
  expect(gate.get('.primary .brand-loading').text()).toContain('加载中')
  expect(gate.get('.primary').attributes('disabled')).toBeDefined()
  await gate.get('.primary').trigger('click')
  expect(gate.emitted('unlock')).toBeUndefined()
})
