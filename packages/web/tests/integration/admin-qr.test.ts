// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { adminPage, response } from '../mocks/admin'
import { pendingResponse } from '../mocks/http'
import { setupWeb } from '../setup'
import { siteConfig, qrRows } from '../fixtures/site'
import { previewFile } from '@/views/admin/site/qr'
setupWeb()
const png = new File(['sample'], 'example.png', { type: 'image/png' })
function images() {
  const decode = vi.fn().mockResolvedValue(undefined)
  const revoke = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:test')
      static revokeObjectURL = revoke
    },
  )
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 256
      naturalHeight = 2048
      decode = decode
    },
  )
  return { decode, revoke }
}
test('受控选择拒绝不支持格式、过大、无法解码与越界图片，预览地址释放', async () => {
  const { decode, revoke } = images()
  await expect(previewFile(new File(['svg'], 'test.png', { type: 'image/svg+xml' }))).rejects.toThrow(
    'PNG',
  )
  await expect(
    previewFile(new File([new Uint8Array(2097153)], 'big.png', { type: 'image/png' })),
  ).rejects.toThrow('MiB')
  decode.mockRejectedValueOnce(Error())
  await expect(previewFile(png)).rejects.toThrow('解码')
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 2049
      naturalHeight = 255
      decode = decode
    },
  )
  await expect(previewFile(png)).rejects.toThrow('宽高')
  expect(revoke).toHaveBeenCalledTimes(2)
})
async function open() {
  const page = await adminPage('site', (c) =>
    c.path === '/admin/config/site_config' ? response(siteConfig) : undefined,
  )
  const mocks = images()
  async function choose(file?: File) {
    const field = page.view.get('input[type=file]')
    Object.defineProperty(field.element, 'files', { value: file ? [file] : [], configurable: true })
    await field.trigger('change')
    await flushPromises()
  }
  async function submit() {
    await page.view.get('dialog form').trigger('submit')
    await flushPromises()
  }
  return { ...mocks, ...page, choose, submit }
}
test('取消及替换失败保留原图，同图重试使用原键，保存站点前仅草稿可见', async () => {
  const { click, choose, submit, view, fill, revoke, writes } = await open()
  await click('编辑')
  await choose()
  await choose(new File(['fake'], 'fake.svg'))
  expect(view.text()).toContain('请选择 PNG')
  await choose(png)
  expect(view.get('dialog img').attributes('src')).toBe('blob:test')
  await choose(new File(['invalid'], 'wrong.pdf'))
  expect(view.get('dialog img').attributes('src')).toBe('blob:test')
  // 旧提示的离场动画可能与新提示重叠，等到弹窗中只剩本次错误再断言。
  const messages = () => view.findAll('dialog .el-message--error').map((item) => item.text())
  await vi.waitFor(() => expect(messages()).toEqual([expect.stringContaining('已保留原图')]))
  expect(view.find('dialog form [role=alert]').exists()).toBe(false)
  await click('恢复原图')
  expect(view.get('dialog img').attributes('src')).toContain('code0.png')
  await choose(png)
  const mock = vi.mocked(fetch)
  mock.mockResolvedValueOnce(response({ message: '格式不符' }, 422))
  await submit()
  await vi.waitFor(() => expect(messages()).toEqual(['格式不符']))
  const [url, first] = mock.mock.calls.at(-1)!
  expect(url).toBe('/api/admin/qr-images')
  expect((first!.body as FormData).get('file')).toEqual(png)
  expect(new Headers(first!.headers).has('Content-Type')).toBe(false)
  mock.mockResolvedValueOnce(response({ imageKey: 'new.png' }))
  await submit()
  const key = new Headers(first!.headers).get('Idempotency-Key')
  expect(key).toBeTruthy()
  expect(new Headers(mock.mock.calls.at(-1)![1]!.headers).get('Idempotency-Key')).toBe(key)
  expect(revoke).toHaveBeenCalledTimes(2)
  await view.get('.qr-thumb').trigger('click')
  expect(view.get('dialog img').attributes('src')).toContain('new.png')
  await click('关闭')
  await click('编辑')
  await fill('dialog input[maxlength="20"]', '改名')
  await submit()
  expect(view.text()).toContain('改名')
  expect(writes()).toHaveLength(0)
  await click('保存并生效')
  expect(writes()[0].body.value.qrCodes[0]).toMatchObject({
    id: 'q0',
    imageKey: 'new.png',
    name: '改名',
  })
})
test('新增只需名称和选图，关闭可取消，新条目追加并生成独立标识', async () => {
  const { click, view, fill, choose, submit, writes } = await open()
  await click('新增二维码')
  await click('关闭')
  await click('新增二维码')
  await submit()
  expect(view.get('dialog .primary').attributes('disabled')).toBeDefined()
  await choose(new File(['fake'], 'fake.svg'))
  expect(view.get('dialog .el-message--error').text()).toContain('请选择 PNG')
  expect(view.find('dialog form [role=alert]').exists()).toBe(false)
  expect(view.find('dialog img').exists()).toBe(false)
  await choose(png)
  expect(view.get('dialog img').attributes('alt')).toBe('二维码预览')
  expect(view.find('dialog .app-select').exists()).toBe(false)
  expect(view.find('dialog input[maxlength="4"]').exists()).toBe(false)
  await fill('dialog input[maxlength="20"]', '盘觅🚀交流群')
  expect(view.get('dialog .primary').attributes('disabled')).toBeUndefined()
  await fill('dialog input[maxlength="50"]', '新说明')
  expect(view.get('dialog img').attributes('alt')).toBe('盘觅🚀交流群')
  expect(view.get('.upload-row .caption').text()).toBe('新说明')
  vi.mocked(fetch).mockResolvedValueOnce(response({ imageKey: 'new.png' }))
  await submit()
  expect(view.findAll('.ordered-item')).toHaveLength(4)
  await click('保存并生效')
  expect(writes()[0].body.value.qrCodes[3]).toEqual({
    id: expect.any(String),
    order: 4,
    name: '盘觅🚀交流群',
    description: '新说明',
    enabled: true,
    imageKey: 'new.png',
  })
})
test.each(['decode', 'upload'])('离开管理页后丢弃迟到的 %s 结果，释放预览', async (step) => {
  const { click, choose, submit, revoke, decode, go, session, view } = await open()
  await click('编辑')
  const wait = pendingResponse()
  if (step === 'decode') decode.mockReturnValueOnce(wait.promise)
  await choose(png)
  if (step === 'upload') {
    vi.mocked(fetch).mockReturnValueOnce(wait.promise)
    await submit()
  }
  await go('users')
  expect(view.find('dialog').exists()).toBe(true)
  // 提交期间常规导航被拦截，但会话到期必须能销毁弹窗并丢弃晚到响应。
  const actor = session.user
  session.expire(false)
  await flushPromises()
  expect(view.find('dialog').exists()).toBe(false)
  wait.reply({ imageKey: 'late.png' })
  await flushPromises()
  expect(revoke).toHaveBeenCalledWith('blob:test')
  session.user = actor
  await flushPromises()
  await go('site')
  await view.get('.qr-thumb').trigger('click')
  expect(view.get('dialog img').attributes('src')).toContain('code0.png')
})

test('删除二维码确认时重新排序仍移除原来选中的入口，无图入口显示占位', async () => {
  const { view } = await adminPage('site', (call) => {
    if (call.path.endsWith('site_config'))
      return response({
        ...siteConfig,
        qrCodes: qrRows(2).map((row, i) => (i === 1 ? { ...row, imageKey: '' } : row)),
      })
  })
  expect(view.findAll('.qr-thumb')[1].text()).toBe('二维码')
  const remove = view.get('button[aria-label^="删除二维码 "]').trigger('click')
  await view.get('.handle').trigger('keydown.down')
  await remove
  await flushPromises()
  expect(view.findAll('.ordered-item')).toHaveLength(1)
  expect(view.get('.ordered-item').text()).toContain('盘觅小程序')
})
