import { test, expect } from 'vitest'
import { parseSearchQuery } from '@/views/portal/search/query'

test('旧多选链接仅保留第一个非空网盘', () => {
  expect(
    parseSearchQuery({
      keyword: '  构图 ',
      type: ['quark', null, 'baidu', 'quark'],
      range: 'week',
      sort: 'relevance',
    }),
  ).toEqual({ keyword: '构图', type: ['quark'], range: 'week', sort: 'relevance' })
})
test('网址中不支持的筛选值回退到默认选项', () => {
  expect(parseSearchQuery({ keyword: null, type: 'quark', sort: 'x', range: 'y' })).toEqual({
    keyword: '',
    type: ['quark'],
    range: 'all',
    sort: 'latest',
  })
})
