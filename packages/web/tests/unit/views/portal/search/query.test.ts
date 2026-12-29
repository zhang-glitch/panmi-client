import { test, expect } from 'vitest'
import { parseSearchQuery } from '@/views/portal/search/query'

test('重复的网盘参数无效，其他筛选保留', () => {
  expect(
    parseSearchQuery({
      keyword: '  构图 ',
      type: ['quark', null, 'baidu', 'quark'],
      range: 'week',
      sort: 'relevance',
    }),
  ).toEqual({ keyword: '构图', type: [], range: 'week', sort: 'relevance' })
})
test('网址中不支持的筛选值回退到默认选项', () => {
  expect(parseSearchQuery({ keyword: null, type: 'quark', sort: 'x', range: 'y' })).toEqual({
    keyword: '',
    type: ['quark'],
    range: 'all',
    sort: 'latest',
  })
})
