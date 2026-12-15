// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { adminPage, response } from '../mocks/admin'
import { setupWeb } from '../setup'
import { siteConfig, notice, qrRows } from '../fixtures/site'
import { pendingResponse } from '../mocks/http'
setupWeb()
async function sitePage(count = 3) {
  const base = { ...siteConfig, qrCodes: qrRows(count) }
  const page = await adminPage('site', (c) => {
    if (c.path === '/admin/config/site_config')
      return response(c.body ? { ...base, ...c.body.value } : base, 200, '"12"', 'applied')
    if (c.path === '/admin/notices' && c.method === 'GET')
      return response({
        items: [
          notice,
          { ...notice, id: 'waiting', published: false, publishedAt: undefined },
          { ...notice, id: 'off', published: false },
        ],
        nextCursor: 'n+',
      })
    if (c.path.startsWith('/admin/notices')) return response({ items: [] })
  })
  async function submit() {
    await page.view.get('dialog form').trigger('submit')
    await flushPromises()
  }
  return { ...page, submit }
}
test('站点字段、排序和删除汇入一个草稿，公告编辑不提交站点，撤销还原', async () => {
  const { view, fill, click, writes, go, submit, confirm, session } = await sitePage()
  expect(view.text()).toContain('已下线')
  await fill('input[maxlength="32"]', '新站点')
  await fill('input[maxlength="100"]', '新标语')
  await fill('.site-fields select', 'dark')
  await fill('textarea[maxlength="2000"]', '新的免责声明')
  await fill('.words textarea[rows="3"]', '插画,摄影，插画')
  await fill('input[maxlength="200"]', '欢迎')
  await fill('input[maxlength="500"]:not([placeholder])', '去赚积分')
  await fill('input[maxlength="500"][placeholder]', 'http://bad.test')
  expect(view.get('.admin-save .primary').attributes('disabled')).toBeDefined()
  await fill('input[maxlength="500"][placeholder]', 'user@domain.test')
  await fill('[aria-label="序号 q2"]', '0')
  await fill('[aria-label="启用 盘觅社区"]', false)
  await click('预览')
  expect(view.get('dialog img').attributes('src')).toBe('/api/qr-images/code2.png')
  await click('关闭')
  confirm.mockReturnValueOnce(false)
  await click('删除')
  expect(view.findAll('.ordered-item')).toHaveLength(3)
  await click('删除', 1)
  await click('编辑公告')
  await view.get('dialog select').setValue(false)
  await submit()
  expect(writes()).toHaveLength(1)
  expect(writes()[0]).toMatchObject({
    method: 'PUT',
    path: '/admin/notices/intro',
    body: { published: false, revision: 2 },
  })
  expect(session.inboxRevision).toBe(1)
  await go('rules')
  await go('site')
  expect(view.get<HTMLInputElement>('input[maxlength="32"]').element.value).toBe('新站点')
  await click('保存并生效')
  const save = writes()[1]
  expect(save.headers.get('If-Match')).toBe('"12"')
  expect(save.body.value).toMatchObject({
    siteName: '新站点',
    slogan: '新标语',
    defaultTheme: 'dark',
    disclaimer: '新的免责声明',
    hotKeywords: ['插画', '摄影'],
    firstVisitTip: '欢迎',
    insufficientPointsText: '去赚积分',
    feedbackTarget: 'user@domain.test',
    features: siteConfig.features,
    qrCodes: [
      { id: 'q2', enabled: false, order: 1 },
      { id: 'q1', order: 2 },
    ],
  })
  expect(save.body.value).not.toHaveProperty('updatedAt')
  await click('删除')
  await click('撤销修改')
  expect(view.findAll('.ordered-item')).toHaveLength(2)
})
test('公告列表分页、独立草稿与重试幂等，冲突保留输入，主动刷新后恢复发布', async () => {
  const { view, click, fill, calls, submit, writes } = await sitePage()
  await click('加载更多')
  expect(calls.at(-1)?.path).toBe('/admin/notices?cursor=n%2B')
  await click('新增公告')
  await submit()
  expect(writes()).toHaveLength(0)
  await fill('dialog input', ' 新公告 ')
  await fill('dialog textarea', '完整正文')
  await view.get('dialog select').setValue(false)
  const wait = pendingResponse()
  const fetch = vi.mocked(globalThis.fetch)
  fetch.mockReturnValueOnce(wait.promise)
  await submit()
  const first = fetch.mock.calls.at(-1)![1]?.headers as Record<string, string>
  wait.reply({ message: '请重试' }, 503)
  await flushPromises()
  expect(view.text()).toContain('请重试')
  await submit()
  expect(writes()[0]).toMatchObject({
    method: 'POST',
    body: { title: '新公告', body: '完整正文', published: false },
  })
  expect(writes()[0].headers.get('Idempotency-Key')).toBe(first['Idempotency-Key'])
  await click('编辑公告', 2)
  await view.get('dialog select').setValue(true)
  expect(view.get('dialog .primary').text()).toBe('恢复发布')
  fetch.mockResolvedValueOnce(response({ code: 'VERSION_CONFLICT', message: '版本不一致' }, 409))
  await submit()
  expect(view.text()).toContain('版本不一致')
  await submit()
  expect(writes()).toHaveLength(1)
  await click('放弃本次输入并刷新公告')
  await click('编辑公告', 2)
  await view.get('dialog select').setValue(true)
  await submit()
  expect(writes()[1].body.published).toBe(true)
  await click('新增公告')
  await click('关闭')
})
test('迟到的公告响应不能更新新页面的红点，最多二十个入口', async () => {
  const { view, click, fill, go, submit, session } = await sitePage(20)
  expect(view.findAll('.ordered-item')).toHaveLength(20)
  expect(view.get('.admin-sheet button.quiet').attributes('disabled')).toBeDefined()
  await click('新增公告')
  await fill('dialog input', '新公告')
  await fill('dialog textarea', '新正文')
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  await submit()
  await go('users')
  wait.reply(notice)
  await flushPromises()
  expect(session.inboxRevision).toBe(0)
})

test('站点读取失败不阻塞公告管理，上传引用失效时保留草稿', async () => {
  let unavailable = true
  const { view, click, fill, writes } = await adminPage('site', (c) => {
    if (c.path === '/admin/notices') return response({ items: [notice] })
    if (c.path === '/admin/config/site_config') {
      if (unavailable) return response({ message: '站点配置暂不可用' }, 503)
      if (c.method === 'PUT')
        return response({ message: '图片失效', fields: { qrCodes: '请重新上传' } }, 422)
      return response(siteConfig)
    }
  })
  expect(view.text()).toContain('站点配置暂不可用')
  expect(view.text()).toContain(notice.title)
  await click('编辑公告')
  await click('关闭')
  unavailable = false
  await click('重试')
  await fill('input[maxlength="32"]', '待保存')
  await click('保存并生效')
  expect(writes()).toHaveLength(1)
  expect(view.text()).toContain('请重新上传')
  expect(view.get<HTMLInputElement>('input[maxlength="32"]').element.value).toBe('待保存')
  await click('撤销修改')
  expect(view.get<HTMLInputElement>('input[maxlength="32"]').element.value).toBe(siteConfig.siteName)
})
