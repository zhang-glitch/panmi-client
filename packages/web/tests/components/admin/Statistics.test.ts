// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import MetricBars from '@/views/admin/stats/components/MetricBars.vue'
import QualityPanel from '@/views/admin/stats/components/QualityPanel.vue'
import { quality } from '../../fixtures/moderation'
import { choose } from '../../fields'
import { setupWeb } from '../../setup'
setupWeb()

test('热词翻页回到标题，换统计范围重置为第一页', async () => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ name: '词' + i, value: String(i), percent: i }))
  const view = mount(MetricBars, { props: { title: '热词', rows } })
  const scroll = vi.fn()
  view.get('h2').element.scrollIntoView = scroll
  await view.get('.pages button:last-child').trigger('click')
  expect(view.get('.metric').text()).toContain('词10')
  await view.get('.pages button').trigger('click')
  expect(scroll).toHaveBeenCalledTimes(2)
  await view.get('.pages button:last-child').trigger('click')
  await view.setProps({ rows: rows.slice(0, 3) })
  expect(view.findAll('.metric')).toHaveLength(3)
})

test('来源健康度按类型、异常、成功率和名称筛选，旧数据切换后回退全部', async () => {
  const sources = Array.from({ length: 11 }, (_, i) => ({
    ...quality[0].sources[0],
    name: '来源' + i,
    attempts: 10,
    successes: i,
    failures: 10 - i,
    timeouts: 0,
  }))
  const empty = { ...sources[0], name: '无样本', failures: 0, attempts: 0, kind: 'unknown' as const }
  const old = { ...empty, name: '未知' }
  const view = mount(QualityPanel, {
    props: { rows: [{ ...quality[0], sources: [...sources, empty, old] }] },
    attachTo: document.body,
  })
  const title = view.findAll('h3').at(-1)!.element
  title.scrollIntoView = vi.fn()
  expect(view.findAll('.health')).toHaveLength(8)
  await view.get('.pagination button:last-child').trigger('click')
  expect(view.findAll('.health')).toHaveLength(2)
  await view.get('.pagination button').trigger('click')
  const segment = (i: number) => view.findAll('.source-segments button')[i].trigger('click')
  await segment(2)
  expect(view.text()).toContain('暂无该类型')
  await view.get('p button').trigger('click')
  expect(view.get('.health b').text()).toContain('来源0')
  await choose(view, 'desc', '健康度筛选')
  expect(view.get('.health b').text()).toContain('来源10')
  await view.get('input[type=search]').setValue('无匹配')
  expect(view.text()).toContain('没有匹配的来源')
  await view.get('p button').trigger('click')
  await view.get('.admin-row .link').trigger('click')
  expect(document.activeElement).toBe(title)
  await segment(3)
  expect(view.text()).toContain('暂无异常来源')
  expect(view.get('p button').text()).toContain('查看全部未分类')
  await view.get('p button').trigger('click')
  expect(view.findAll('.health')).toHaveLength(2)
  await view.setProps({ rows: [{ ...quality[0], sources }] })
  expect(view.findAll('.health')).toHaveLength(8)
  await segment(1)
  await view.get('input[type=search]').setValue('来源7')
  expect(view.findAll('.health')).toHaveLength(1)
})
