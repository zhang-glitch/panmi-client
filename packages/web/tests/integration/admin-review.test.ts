// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { pendingResponse } from '../mocks/http'
import { reviewItem, online, candidate } from '../fixtures/moderation'
import { useSiteStore } from '@/stores/site'
import { config } from '../fixtures/portal'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
setupWeb()

test('管理列表可直接发布并按实际回执刷新，旧服务返回待审时不误报成功', async () => {
  const { view, click } = await adminPage('review')
  const site = useSiteStore()
  site.config = undefined
  site.failed = true
  await flushPromises()
  await click('重试')
  site.config = config
  await flushPromises()
  await click('发布工具')
  expect(view.getComponent(SubmissionDialog).text()).toContain('直接发布')
  view.getComponent(SubmissionDialog).vm.$emit('close')
  await flushPromises()
  expect(view.findComponent(SubmissionDialog).exists()).toBe(false)
  for (const visible of [true, false]) {
    await click('发布工具')
    view
      .getComponent(SubmissionDialog)
      .vm.$emit('saved', { ...reviewItem, status: visible ? 'approved' : 'pending', visible })
    await flushPromises()
    expect(view.text()).toContain(visible ? '工具已发布' : '已提交，待审核')
    expect(view.findComponent(SubmissionDialog).exists()).toBe(false)
  }
  view.unmount()
})
async function openReview() {
  useSiteStore().config = config
  const page = await adminPage('review', (call) =>
    call.method === 'GET' ? response({ items: [reviewItem], pendingCount: 2 }) : response(reviewItem),
  )
  async function submit() {
    await page.view.get('dialog form').trigger('submit')
    await flushPromises()
  }
  return { ...page, submit }
}
test('审核列表与分类读取同时失败时只提供一次重试，一起恢复', async () => {
  let failed = true
  const { view, click } = await adminPage('review', ({ path }) => {
    if (failed && path.startsWith('/admin/tools')) return response({ message: '网络异常' }, 503)
  })
  const site = useSiteStore()
  site.config = undefined
  site.failed = true
  await flushPromises()
  expect(view.findAll('.retry-note')).toHaveLength(1)
  expect(view.get('.fill-retry').text()).toContain('网络异常')
  failed = false
  await click('重试')
  expect(site.config).toBeDefined()
  expect(view.find('.retry-note').exists()).toBe(false)
})

test('审核分页沿用查询条件，切换展示状态从头查，旧分类与缺稿降级', async () => {
  const { view, click, fill, calls } = await adminPage('review', (call) =>
    response(
      call.path.includes('cursor=')
        ? {
            items: [
              {
                ...reviewItem,
                id: 'new',
                approved: undefined,
                candidate: undefined,
                status: 'rejected',
                reason: '内容不符',
                hiddenReason: '已下线',
              },
            ],
          }
        : { items: [reviewItem], nextCursor: 'abc+' },
    ),
  )
  await fill('input[type=search]', '  a+b  ')
  await click('待审')
  await fill('.app-select', 'false')
  await fill('input[type=search]', '新输入')
  await click('加载更多')
  expect(calls.at(-1)?.path).toBe(
    '/admin/tools?status=pending&visible=false&keyword=a%2Bb&cursor=abc%2B',
  )
  expect(view.text()).toContain('稿件内容不可用')
  expect(view.text()).not.toContain('内容不符')
  vi.stubGlobal('innerWidth', 375)
  await view.get('.reason-trigger').trigger('click')
  await flushPromises()
  const panel = document.querySelector('.reason-panel')!
  expect(panel.textContent).toContain('拒绝原因内容不符')
  expect(panel.textContent).toContain('隐藏原因已下线')
  panel.querySelector('button')!.click()
  await flushPromises()
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(decodeURIComponent(calls.at(-1)!.path)).toContain('keyword=新输入')
  expect(view.findAll('article')).toHaveLength(1)
})
test('窄屏更多操作可取消，删除仍需确认', async () => {
  const { view, click, writes } = await openReview()
  await click('更多')
  expect(view.get('dialog').text()).toContain('更多操作')
  await click('关闭')
  expect(view.find('dialog').exists()).toBe(false)
  await click('更多')
  await click('删除')
  expect(view.findAll('dialog')).toHaveLength(1)
  expect(view.get('dialog').text()).toContain('删除')
  expect(writes()).toHaveLength(0)
})
test('确认候选变更后按版本通过，拒绝和隐藏各自写明原因', async () => {
  const { click, view, submit, writes, fill } = await openReview()
  expect(view.get('.source-segments span').text()).toBe('2')
  expect(view.text()).toContain('图像')
  await click('通过')
  expect(view.get('dialog').text()).toContain(candidate.url)
  expect(writes()).toHaveLength(0)
  await submit()
  expect(writes()[0]).toMatchObject({
    path: '/admin/tools/tool/review',
    body: { decision: 'approve', revision: 7 },
  })
  expect(view.text()).toContain('通过成功')
  view.getComponent(SuccessFeedback).vm.$emit('update:modelValue', '')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(false)
  for (const label of ['拒绝', '隐藏']) {
    await click(label)
    if (label === '隐藏') {
      expect(view.get('dialog .decision-target').text()).toContain(online.url)
      expect(view.get('dialog').text()).not.toContain(candidate.url)
      expect(view.find('dialog .comparison').exists()).toBe(false)
    }
    await fill('textarea', '  ')
    const count = writes().length
    await submit()
    expect(writes()).toHaveLength(count)
    expect(view.get('dialog .primary').attributes('disabled')).toBeDefined()
    await fill('textarea', '  重复收录 ')
    await submit()
  }
  expect(writes()[1].body).toEqual({ decision: 'reject', reason: '重复收录', revision: 7 })
  expect(writes()[2]).toMatchObject({
    path: '/admin/tools/tool/visibility',
    body: { visible: false, reason: '重复收录', revision: 7 },
  })
})
test('只有已发布版本时恢复展示，删除携带 If-Match，版本冲突要求刷新', async () => {
  const { view, click, writes, buttons } = await adminPage('review', (call) =>
    call.method === 'GET'
      ? response({
          items: [{ ...reviewItem, visible: false, status: 'approved', candidate: undefined }],
        })
      : response({}),
  )
  expect(buttons('通过')).toHaveLength(0)
  expect(view.get('.review-state').text()).toBe('已隐藏')
  await click('恢复展示')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes()[0].body).toEqual({ revision: 7, visible: true })
  await click('删除')
  await click('关闭')
  await click('删除')
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes()[1].headers.get('If-Match')).toBe('"7"')
  await click('删除')
  vi.mocked(fetch).mockResolvedValueOnce(
    response({ code: 'VERSION_CONFLICT', message: '工具已变更' }, 409),
  )
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(view.get('dialog fieldset').attributes('disabled')).toBeDefined()
  await view.get('dialog form').trigger('submit')
  await flushPromises()
  expect(writes()).toHaveLength(2)
  await click('放弃本次输入并刷新列表')
  expect(view.find('dialog').exists()).toBe(false)
})
test('编辑已发布内容不混入候选，网址判重定位与可恢复失败均保留输入', async () => {
  const { view, click, submit, writes, fill } = await openReview()
  await click('编辑已发布版')
  const name = 'dialog input[maxlength="48"]',
    url = 'dialog input[type=url]'
  expect(view.get<HTMLInputElement>(url).element.value).toBe(online.url)
  await fill(name, '')
  await submit()
  expect(view.text()).toContain('请填写名称')
  await fill(name, '新名称')
  await fill(url, 'ftp://a.test')
  await submit()
  expect(view.text()).toContain('请填写完整')
  expect(writes()).toHaveLength(0)
  await fill(url, 'https://example.test/dup')
  vi.mocked(fetch).mockResolvedValueOnce(
    response({ code: 'TOOL_DUPLICATE', message: '网址已存在' }, 409),
  )
  await submit()
  expect(view.get('dialog [role=alert]').text()).toContain('网址已存在')
  await fill(url, online.url)
  vi.mocked(fetch).mockRejectedValueOnce(Error('离线'))
  await submit()
  expect(view.text()).toContain('网络异常')
  await submit()
  expect(writes()[0]).toMatchObject({
    method: 'PUT',
    path: '/tools/tool',
    body: { ...online, name: '新名称', revision: 7 },
  })
})
test.each([200, 409])('无已发布版本时编辑候选稿，离开后写入返回 %i 不刷新旧列表', async (status) => {
  const { view, click, go, session, calls } = await adminPage('review', () =>
    response({ items: [{ ...reviewItem, approved: undefined }] }),
  )
  await click('编辑')
  expect(view.get('dialog h2').text()).toBe('编辑候选稿')
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  await view.get('dialog form').trigger('submit')
  await go('users')
  expect(view.find('dialog').exists()).toBe(true)
  // 提交期间常规导航被拦截，但会话到期必须能销毁弹窗并丢弃晚到响应。
  session.expire(false)
  await flushPromises()
  expect(view.find('dialog').exists()).toBe(false)
  const count = calls.length
  wait.reply(status === 409 ? { code: 'TOOL_DUPLICATE' } : reviewItem, status)
  await flushPromises()
  expect(calls).toHaveLength(count)
})

test('逐项清空状态、展示范围和查询词，查询恢复无筛选', async () => {
  const { view, click, fill, calls } = await adminPage('review')
  await click('待审')
  await click('清空筛选')
  await fill('.app-select', 'false')
  await click('清空筛选')
  await fill('input[type=search]', '素材')
  await click('查询')
  expect(view.text()).toContain('没有符合条件的工具')
  await click('清空筛选')
  expect(calls.at(-1)?.path).not.toContain('keyword')
  expect(view.text()).toContain('暂无工具投稿')
})
test('历史非网页地址只允许复制，待审稿和已发布稿各自显示可用操作', async () => {
  const { view } = await adminPage('review', () =>
    response({
      items: [
        { ...reviewItem, visible: false, candidate: { ...candidate, url: 'legacy:address' } },
        { ...reviewItem, id: 'public', status: 'approved', visible: true, candidate: undefined },
      ],
    }),
  )
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  expect(view.findAll('.review-state').map((item) => item.text())).toEqual(['待审原版已隐藏', '已发布'])
  expect(view.get('.address').find('a').exists()).toBe(false)
  await view.get('[aria-label=复制工具网址]').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledWith('legacy:address')
  expect(view.find('[aria-label=网址已复制]').exists()).toBe(true)
  expect(view.findAll('.visibility-action').map((button) => button.text())).toEqual(['恢复展示', '隐藏'])
})
