// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { test, expect } from 'vitest'
import SearchFilters from '@/views/portal/search/components/SearchFilters.vue'
import { parseSearchQuery } from '@/views/portal/search/query'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { setupWeb } from '../../setup'

setupWeb()
test('网盘筛选支持撤销、清空、确认与移除，时间和排序只发送变更字段', async () => {
  useSiteStore().config = config
  const query = parseSearchQuery({ keyword: '图', type: 'a' })
  const view = mount(SearchFilters, { props: { query } })
  const menu = view.get('#diskBtn')
  await menu.trigger('click')
  await view.get('.disk-chip').trigger('click')
  expect(view.get('.disk-chip').attributes('aria-pressed')).toBe('false')
  await view.get('.filters').trigger('keydown', { key: 'Escape' })
  expect(view.emitted('change')).toBeUndefined()
  await menu.trigger('click')
  expect(view.get('.disk-chip').attributes('aria-pressed')).toBe('true')
  await view.get('#diskMenu button:nth-child(2)').trigger('click')
  await view.get('.disk-chip').trigger('click')
  await view.get('#diskMenu .primary').trigger('click')
  await view.get('#chosen button').trigger('click')
  await view.get('select[aria-label=时间范围]').setValue('week')
  await view.get('select[aria-label=排序]').setValue('relevance')
  expect(view.emitted('change')).toEqual([
    [{ type: ['a'] }],
    [{ type: [] }],
    [{ range: 'week' }],
    [{ sort: 'relevance' }],
  ])
  await menu.trigger('click')
  await view.setProps({ query: { ...query, type: [] } })
  expect(view.find('#diskMenu').exists()).toBe(false)
  expect(query.type).toEqual(['a'])
})
