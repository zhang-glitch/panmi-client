import { expect, test } from 'vitest'
import { pick, payload, words } from '@/modules/admin/config/fields'
import { expiry, status } from '@/views/admin/codes/code'
import { nameProblem, linkProblem, queryOf } from '@/views/admin/rankings/boards'
import { board, trend, gift } from '../../../fixtures/admin'
test('编辑分类时原样保留榜单，词组按首个出现顺序保留', () => {
  const base = { key: 'tool_config' as const, githubBoards: [board], updatedBy: 'system', updatedAt: 'date' }
  expect(pick('rankings', base)).toEqual({ githubBoards: [board] })
  expect(payload('tools', base, { dailySubmitLimit: 2 })).toEqual({ dailySubmitLimit: 2, githubBoards: [board] })
  expect(words(' 甲，乙,甲\n,  丙 ')).toEqual(['甲', '乙', '丙'])
})
test('重复、保留条件与外部链接不可用于试查', () => {
  const prefix = 'https://github.com/search?'
  for (const params of [
    'q=x&q=y',
    'q=x&secret=1',
    'type=issues&q=x',
    'q=pushed:1',
    'q=OR',
    'q=' + 'x'.repeat(161),
  ])
    expect(queryOf(prefix + params)).toBeUndefined()
  expect(queryOf('https://api.github.com/search/repositories?q=c%2B%2B')).toBe('c++')
  expect(linkProblem({ ...board, url: 'https://example.org' }, [])).toContain('链接')
  expect(nameProblem(board, [board])).toContain('名称')
  expect(linkProblem(board, [trend, { ...board, name: '其他' }])).toContain('重复配置')
  expect(linkProblem(trend, [])).toBe('')
})
test('截止日按北京时间含当日，区分已过期、停用、用尽和可领', () => {
  expect(expiry('2028-02-29')).toBe('2028-02-29T16:00:00.000Z')
  expect(status({ ...gift, disabled: true })).toBe('已停用')
  expect(status({ ...gift, used: 1 })).toBe('已用尽')
  expect(status({ ...gift, expiresAt: '2001-01-01' })).toBe('已过期')
  expect(status(gift)).toBe('可领取')
})
