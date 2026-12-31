// @vitest-environment jsdom
import { choose } from '../fields'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import { test, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useStats } from '@/views/admin/stats/composables/useStats'
import { setupWeb, mountLogic } from '../setup'
import { adminPage, response } from '../mocks/admin'
import { pendingResponse } from '../mocks/http'
import { report, closed, inspected, stats, quality } from '../fixtures/moderation'
setupWeb()
async function openReport() {
  const page = await adminPage('reports', (call) => {
    if (call.method === 'PUT') return response({ ...closed, id: report.id })
    if (call.path.endsWith('/r')) return response(inspected)
    return response({ items: [report] })
  })
  await page.click('处理')
  async function submit() {
    await page.view.get('dialog form').trigger('submit')
    await flushPromises()
  }
  return { ...page, submit }
}
test('统计失败可重试，空排名和按日数值可读，切页忽略迟到结果', async () => {
  let count = 0
  const { view, click, go } = await adminPage('stats', (call) => {
    if (call.path === '/admin/stats')
      return ++count === 1
        ? response({ message: '权限不足' }, 403)
        : response(count === 2 ? { ...stats, keywords: [], sources: [] } : stats)
  })
  expect(view.text()).toContain('权限不足')
  await click('重试')
  expect(view.text().match(/暂无数据/g)).toHaveLength(2)
  await click('近 7 天')
  expect(view.text()).toContain('91.7%')
  expect(view.find('tbody').exists()).toBe(false)
  const details = view.get('details')
  await details.get('summary').trigger('click')
  await vi.waitFor(() => expect(details.find('tbody').exists()).toBe(true))
  expect(view.findAll('tbody tr')).toHaveLength(7)
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  await click('近 7 天')
  expect(view.text()).toContain('加载中')
  await go('reports')
  wait.reply(stats)
  await flushPromises()
  expect(view.text()).not.toContain('来源成功率')
})
test('举报列表按状态续页，已结案记录仅展示处理结果', async () => {
  const { view, click, calls, buttons } = await adminPage('reports', (call) =>
    response(
      call.path.includes('cursor=')
        ? { items: [{ ...closed, id: 'ignored', status: 'ignored' }] }
        : { items: [closed], nextCursor: '2' },
    ),
  )
  await click('已处理')
  await click('详情')
  expect(view.get('dialog').text()).toContain(closed.result)
  expect(view.get('dialog').find('form').exists()).toBe(false)
  await click('关闭')
  await click('加载更多')
  expect(calls.at(-1)?.path).toBe('/admin/reports?reportStatus=resolved&cursor=2')
  expect(view.text()).toContain(closed.result)
  expect(buttons('处理')).toHaveLength(0)
  await click('已忽略')
  expect(calls.at(-1)?.path).toBe('/admin/reports?reportStatus=ignored')
})
test('核验需主动请求，可收起，关闭后不复用，处理理由不可空', async () => {
  const { view, click, fill, submit, calls, writes } = await openReport()
  expect(calls.filter((c) => c.path.startsWith('/admin/reports')).map((c) => c.path)).toEqual([
    '/admin/reports',
  ])
  await click('查看链接')
  expect(view.text()).toContain(inspected.extractionCode)
  await click('收起链接')
  expect(view.text()).not.toContain(inspected.url)
  await click('查看链接')
  await click('关闭')
  await click('处理')
  expect(view.text()).not.toContain(inspected.url)
  await submit()
  await fill('.app-select', 'hide')
  await fill('textarea', '   ')
  await submit()
  expect(writes()).toHaveLength(0)
  await fill('textarea', '  已失效 ')
  await submit()
  expect(writes()[0]).toMatchObject({
    path: '/admin/reports/r/resolve',
    method: 'PUT',
    body: { action: 'hide', reason: '已失效' },
  })
  expect(view.get('[role=status]').text()).toBe(closed.result)
})
test('核验没有可用地址仍可忽略，失败保留理由，成功后重新拉取', async () => {
  const { view, click, fill, submit } = await openReport()
  vi.mocked(fetch).mockResolvedValueOnce(response({ report, available: false }))
  await click('查看链接')
  expect(view.text()).toContain('链接已不可用')
  await fill('.app-select', 'ignore')
  await fill('textarea', '无效举报')
  vi.mocked(fetch).mockResolvedValueOnce(response({ message: '处理失败' }, 500))
  await submit()
  expect(view.get('dialog [role=alert]').text()).toBe('处理失败')
  expect(view.get<HTMLTextAreaElement>('textarea').element.value).toBe('无效举报')
  vi.mocked(fetch).mockResolvedValueOnce(response({ ...report, status: 'ignored' }))
  await submit()
  expect(view.text()).toContain('举报已处理')
  view.getComponent(SuccessFeedback).vm.$emit('update:modelValue', '')
  await flushPromises()
  expect(view.find('.success-feedback').exists()).toBe(false)
})
test('删除必须再次确认，其他管理员已结案后清除链接，禁止重提并刷新', async () => {
  const { view, click, fill, submit, confirm, writes } = await openReport()
  await click('查看链接')
  await fill('.app-select', 'delete')
  await fill('textarea', '侵权')
  confirm.mockReturnValueOnce(false)
  await submit()
  expect(writes()).toHaveLength(0)
  vi.mocked(fetch).mockResolvedValueOnce(response({ code: 'STATE_CHANGED', message: '已经结案' }, 409))
  await submit()
  expect(view.text()).not.toContain(inspected.url)
  expect(view.text()).toContain('已经结案')
  await submit()
  expect(writes()).toHaveLength(0)
  await click('放弃本次输入并刷新列表')
  expect(view.find('dialog').exists()).toBe(false)
})
test.each([closed, { ...closed, id: report.id }])(
  '核验响应不匹配或已结案时不泄漏地址 %#',
  async (result) => {
    const { view, click } = await openReport()
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...inspected, report: result }))
    await click('查看链接')
    expect(view.text()).toContain('举报状态已变化')
    expect(view.text()).not.toContain(inspected.url)
  },
)
test.each(['inspect', 'resolve'])('切换页面清除核验状态并丢弃迟到的 %s 响应', async (kind) => {
  const { view, click, go, session, fill, submit, calls } = await openReport()
  const wait = pendingResponse()
  vi.mocked(fetch).mockReturnValueOnce(wait.promise)
  if (kind === 'inspect') await click('查看链接')
  else {
    await fill('.app-select', 'ignore')
    await fill('textarea', '重复')
    await submit()
  }
  await go('review')
  expect(view.find('dialog').exists()).toBe(true)
  // 提交期间常规导航被拦截，但会话到期必须能销毁弹窗并丢弃晚到响应。
  session.expire(false)
  await flushPromises()
  expect(view.find('dialog').exists()).toBe(false)
  const count = calls.length
  wait.reply(kind === 'inspect' ? inspected : closed)
  await flushPromises()
  expect(calls).toHaveLength(count)
  expect(view.text()).not.toContain(inspected.url)
})

test('搜索质量沿用管理统计，筛选按版本联动日期，区分空记录', async () => {
  let count = 0
  const { view, click, calls } = await adminPage('stats', (call) => {
    if (call.path === '/admin/stats') {
      const rows = [[], quality, [quality[0]]]
      return response({ ...stats, quality: rows[count++] })
    }
  })
  expect(view.text()).toContain('近 7 天暂无搜索质量记录')
  expect(view.text()).toContain('来源成功率')
  expect(view.text()).toContain('91.7%')
  await click('近 7 天')
  const panel = view.get('.quality')
  expect(panel.text()).toContain('17.5%')
  await choose(panel, '2026-12-16', 1)
  expect(panel.text()).toContain('30%')
  await choose(panel, 3)
  expect(panel.text()).toContain('测试频道')
  expect(panel.text()).not.toContain('公开索引')
  expect(panel.text()).not.toContain('2026-12-16')
  await choose(panel, '2026-12-14', 1)
  await click('近 7 天')
  expect(panel.text()).toContain('公开索引')
  expect(panel.text()).toContain('77%')
  expect(calls.filter((c) => c.path === '/admin/stats')).toHaveLength(3)
})
test('没有来源明细时仍能核对完整次数', async () => {
  const { view } = await adminPage('stats', (call) =>
    call.path === '/admin/stats'
      ? response({ ...stats, quality: [{ ...quality[0], sources: [] }] })
      : undefined,
  )
  expect(view.text()).toContain('暂无来源记录')
  expect(view.get('.quality').text()).toContain('77%')
})

test('筛选无举报时支持回到全部，空列表不重复提供重置', async () => {
  const { view, click, calls } = await adminPage('reports')
  await click('待处理')
  expect(view.text()).toContain('没有符合条件的举报')
  await click('查看全部举报')
  expect(calls.at(-1)?.path).not.toContain('reportStatus')
  expect(view.text()).toContain('暂无举报')
})

test('统计加载中重复切换和选中同一范围不重发请求', async () => {
  const wait = pendingResponse()
  const fetch = vi.fn().mockReturnValue(wait.promise)
  vi.stubGlobal('fetch', fetch)
  const { state } = mountLogic(useStats)
  state.select('all')
  expect(state.range.value).toBe('7')
  wait.reply(stats)
  await flushPromises()
  state.select('7')
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('多年历史按需显示，每页最多九十天，翻到末页仍能查看最早日期', async () => {
  const days = Array.from({ length: 1000 }, (_, index) => ({
    date: new Date(Date.UTC(2021, 0, index + 1)).toISOString().slice(0, 10),
    searches: index,
    unlocks: 0,
  }))
  const { view, click } = await adminPage('stats', (call) =>
    call.path.startsWith('/admin/stats') ? response({ ...stats, days }) : undefined,
  )
  await click('全部历史')
  expect(view.find('tbody').exists()).toBe(false)
  const details = view.get('details')
  await details.get('summary').trigger('click')
  await vi.waitFor(() => expect(details.find('tbody').exists()).toBe(true))
  expect(view.findAll('tbody tr')).toHaveLength(90)
  expect(view.get('tbody th').text()).toBe(days[999].date)
  for (let i = 0; i < 11; i++) await click('下一页')
  expect(view.findAll('tbody tr')).toHaveLength(10)
  expect(view.findAll('tbody th').at(-1)?.text()).toBe(days[0].date)
  await click('上一页')
  expect(view.get('tbody th').text()).toBe(days[99].date)
  await details.get('summary').trigger('click')
  await vi.waitFor(() => expect(view.find('tbody').exists()).toBe(false))
})

test('切换周期读取新数据，图表可查单日，切换失败不展示旧数据', async () => {
  const { view, click, calls } = await adminPage('stats', (call) => {
    if (call.path.endsWith('range=30')) return response({ message: '统计失败' }, 500)
    if (call.path.startsWith('/admin/stats'))
      return response({
        ...stats,
        days: call.path.endsWith('all') ? [stats.days[0]] : stats.days,
        quality: [],
      })
  })
  await click('近 7 天')
  await click('近 30 天')
  expect(view.find('.trend').exists()).toBe(false)
  await click('全部历史')
  expect(calls.at(-1)?.path).toBe('/admin/stats?range=all')
  const details = view.get('details')
  await details.get('summary').trigger('click')
  await vi.waitFor(() => expect(details.find('tbody').exists()).toBe(true))
  expect(view.findAll('tbody tr')).toHaveLength(1)
  const plot = view.get('.plot')
  vi.spyOn(plot.element, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 300 } as DOMRect)
  await plot.trigger('pointermove', { clientX: 20 })
  expect(view.get('.marker').text()).toContain('搜索 120')
  await plot.trigger('pointerleave')
  expect(view.find('.marker').exists()).toBe(false)
})
