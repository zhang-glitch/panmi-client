// @vitest-environment jsdom
import { choose } from '../fields'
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
          { ...notice, id: 'off', published: false, body: '第一段\n第二段' },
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
test('超级管理员可单独开关作者入口，切换时不写入示例资料', async () => {
  const { view, session, fill, click, writes } = await sitePage()
  const toggle = '[aria-label="在首页显示「认识作者」"]'
  expect(view.find(toggle).exists()).toBe(false)
  session.user!.role = 'super_admin'
  await flushPromises()
  expect(view.get(toggle).attributes('aria-checked')).toBe('false')
  await fill(toggle, true)
  expect(writes()).toHaveLength(0)
  await click('保存并生效')
  expect(writes()[0].body.value.authorEntryEnabled).toBe(true)
  expect(writes()[0].body.value.author).toBeUndefined()
  await fill(toggle, false)
  await click('保存并生效')
  expect(writes()[1].body.value.authorEntryEnabled).toBe(false)
})
test('作者资料仅对超级管理员显示，校验通过后写入站点草稿', async () => {
  const { view, session, fill, click, writes } = await sitePage()
  expect(view.find('.author-settings').exists()).toBe(false)
  session.user!.role = 'super_admin'
  await flushPromises()
  await fill('input[aria-label="昵称"]', '')
  expect(view.get('.author-settings').text()).toContain('请填写公开资料')
  await fill('input[aria-label="昵称"]', '灵感盒子')
  await fill('textarea[aria-label="个人简介"]', '')
  expect(view.get('.author-settings').text()).toContain('请填写公开资料')
  await fill('textarea[aria-label="个人简介"]', '写程序，也画画。')
  await fill('input[aria-label="微信号"]', 'a b')
  expect(view.get('.author-settings').text()).toContain('空格')
  await fill('input[aria-label="微信号"]', 'test_demo')
  await fill('input[aria-label="简历链接"]', 'https://user@site.test')
  expect(view.get('.admin-save .primary').attributes('disabled')).toBeDefined()
  await fill('input[aria-label="简历链接"]', 'https://site.test/cv.pdf')
  await fill('input[aria-label="掘金链接"]', 'javascript:test')
  expect(view.get('.author-settings').text()).toContain('HTTPS')
  await fill('input[aria-label="掘金链接"]', 'https://site.test/posts')
  await click('保存并生效')
  expect(writes()[0].body.value.author).toMatchObject({
    name: '灵感盒子',
    bio: '写程序，也画画。',
    wechat: 'test_demo',
    resume: 'https://site.test/cv.pdf',
    links: { 掘金: 'https://site.test/posts', 知乎: '' },
  })
})
test('站点字段、排序和删除汇入一个草稿，公告编辑不提交站点，撤销还原', async () => {
  const { view, fill, click, writes, go, submit, confirm, session } = await sitePage()
  expect(view.text()).toContain('已下线')
  expect(view.findAll('details.notice-body')).toHaveLength(1)
  expect(view.get('details.notice-body p').text()).toBe('第一段\n第二段')
  await fill('input[maxlength="32"]', '新站点')
  await fill('input[maxlength="100"]', '新标语')
  await fill('.site-fields .app-select', 'dark')
  await fill('textarea[maxlength="2000"]', '新的免责声明')
  await fill('.words textarea[placeholder="用逗号或换行分隔"]', '插画,摄影，插画')
  await fill('textarea[maxlength="200"]', '欢迎')
  await fill('textarea[maxlength="500"]', '去赚积分')
  await fill('input[maxlength="500"][placeholder]', 'http://bad.test')
  expect(view.get('.admin-save .primary').attributes('disabled')).toBeDefined()
  await fill('input[maxlength="500"][placeholder]', 'user@domain.test')
  await choose(view, 0, '序号 q2')
  await fill('[aria-label="启用 盘觅社区"]', false)
  await view.get('.qr-thumb').trigger('click')
  expect(view.get('dialog img').attributes('src')).toBe('/api/qr-images/code2.png')
  await click('关闭')
  confirm.mockReturnValueOnce(false)
  await click('删除')
  expect(view.findAll('.ordered-item')).toHaveLength(3)
  await click('删除', 1)
  await view.findAll('.notice-row button')[0].trigger('click')
  await flushPromises()
  await choose(view, false, 0, 'dialog')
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
  await view.get('dialog .dialog-actions button:nth-child(2)').trigger('click')
  expect(view.get('.notice-preview').text()).toContain('完整正文')
  await click('返回编辑')
  await choose(view, false, 0, 'dialog')
  const wait = pendingResponse()
  const fetch = vi.mocked(globalThis.fetch)
  fetch.mockReturnValueOnce(wait.promise)
  await submit()
  const first = fetch.mock.calls.at(-1)![1]?.headers as Record<string, string>
  wait.reply({ message: '请重试' }, 503)
  await flushPromises()
  expect(view.text()).toContain('请重试')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await submit()
  expect(view.find('.success-feedback').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(2400)
  expect(view.find('.success-feedback').exists()).toBe(false)
  vi.useRealTimers()
  expect(writes()[0]).toMatchObject({
    method: 'POST',
    body: { title: '新公告', body: '完整正文', published: false },
  })
  expect(writes()[0].headers.get('Idempotency-Key')).toBe(first['Idempotency-Key'])
  await view.findAll('.notice-row button')[2].trigger('click')
  await flushPromises()
  await choose(view, true, 0, 'dialog')
  expect(view.get('dialog .primary').text()).toBe('恢复发布')
  fetch.mockResolvedValueOnce(response({ code: 'VERSION_CONFLICT', message: '版本不一致' }, 409))
  await submit()
  expect(view.text()).toContain('版本不一致')
  await submit()
  expect(writes()).toHaveLength(1)
  await click('放弃本次输入并刷新公告')
  await view.findAll('.notice-row button')[2].trigger('click')
  await flushPromises()
  await choose(view, true, 0, 'dialog')
  await submit()
  expect(writes()[1].body.published).toBe(true)
  await click('新增公告')
  await click('关闭')
})
test('公告提交期间禁止切走，完成后允许导航，最多二十个入口', async () => {
  const { view, click, fill, go, submit, session } = await sitePage(20)
  expect(view.findAll('.ordered-item')).toHaveLength(20)
  expect(view.get('button.qr-add').attributes('disabled')).toBeDefined()
  await click('新增公告')
  await fill('dialog input', '新公告')
  await fill('dialog textarea', '新正文')
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  await submit()
  await go('users')
  expect(view.find('dialog').exists()).toBe(true)
  wait.reply(notice)
  await flushPromises()
  expect(session.inboxRevision).toBe(0) // 纯草稿不触发消息刷新
  await go('users')
  expect(view.text()).toContain('用户管理')
})

test('站点与公告同时离线，展开公告只保留页面重试，一次恢复两项', async () => {
  let offline = true
  const { view, click, calls } = await adminPage('site', ({ path }) => {
    if (path !== '/admin/notices' && path !== '/admin/config/site_config') return
    if (offline) return response({ message: '网络异常' }, 503)
    return response(path === '/admin/notices' ? { items: [notice] } : siteConfig)
  })
  expect(view.findAll('.retry-note')).toHaveLength(1)
  expect(view.find('.site-list .retry-note').exists()).toBe(false)
  offline = false
  await click('重试')
  expect(view.find('.retry-note').exists()).toBe(false)
  expect(view.text()).toContain(notice.title)
  expect(calls.filter((c) => c.path === '/admin/notices')).toHaveLength(2)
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
  await view.findAll('.notice-row button')[0].trigger('click')
  await flushPromises()
  await click('关闭')
  unavailable = false
  await click('重试')
  await fill('input[maxlength="32"]', '待保存')
  await click('保存并生效')
  expect(writes()).toHaveLength(1)
  expect(view.get('.el-message--error').text()).toContain('请重新上传')
  expect(view.find('.admin-save [role=alert]').exists()).toBe(false)
  expect(view.get<HTMLInputElement>('input[maxlength="32"]').element.value).toBe('待保存')
  await click('撤销修改')
  expect(view.get<HTMLInputElement>('input[maxlength="32"]').element.value).toBe(siteConfig.siteName)
})

test('编辑公告时切页确认保护草稿，取消公开发布不写入', async () => {
  const { view, click, fill, go, confirm, writes, submit } = await sitePage()
  await view.get('[data-panel=notices] .el-collapse-item__header').trigger('click')
  await click('新增公告')
  await fill('dialog input', '保留标题')
  await fill('dialog textarea', '正文')
  confirm.mockReturnValueOnce(false)
  await go('users')
  expect(view.get<HTMLInputElement>('dialog input').element.value).toBe('保留标题')
  await choose(view, true, 0, 'dialog')
  confirm.mockReturnValueOnce(false)
  await submit()
  expect(writes()).toHaveLength(0)
  await go('users')
  expect(view.find('dialog').exists()).toBe(false)
})

test('按管理员恢复面板，校验空名称和免责声明，定位自动展开对应分组', async () => {
  const key = 'panmi-admin-panels:one:site'
  localStorage.setItem(key, JSON.stringify(['guidance', 'removed']))
  const { view, click, fill, writes } = await sitePage()
  expect(view.get('[data-panel=guidance]').classes()).toContain('is-active')
  await click('全部展开')
  await click('全部收起')
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([])
  await fill('input[maxlength="32"]', '')
  await fill('textarea[maxlength="2000"]', '')
  expect(view.find('#siteName-error').exists()).toBe(true)
  expect(view.find('#disclaimer-error').exists()).toBe(true)
  await click('定位问题')
  expect(view.get('[data-panel=information]').classes()).toContain('is-active')
  await fill('input[maxlength="32"]', '已恢复')
  await click('定位问题')
  expect(writes()).toHaveLength(0)
})
test('离开公告编辑后迟到的成功响应不提示成功或刷新其他页面', async () => {
  localStorage.setItem('panmi-admin-panels:one:site', '[')
  const { view, click, fill, submit, session } = await sitePage()
  await click('新增公告')
  await fill('dialog input', '公告标题')
  await fill('dialog textarea', '内容')
  const before = session.inboxRevision
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  await submit()
  view.unmount()
  wait.reply({})
  await flushPromises()
  expect(session.inboxRevision).toBe(before)
})
