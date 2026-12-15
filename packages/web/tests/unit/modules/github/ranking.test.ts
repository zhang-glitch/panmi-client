import { test, expect } from 'vitest'
import { count, detail, publicLink, posterLabels, rankingText } from '@/modules/github/ranking'
import { sheet, repo } from '../../../fixtures/ranking'
test('区分增长、累计和 Fork，保留原文及北京时间', () => {
  expect(count(repo, 'fork')).toBe('20')
  expect(count({ ...repo, forks: null }, 'fork')).toBe('—')
  expect(count(repo, 'active')).toBe('123,456')
  expect(detail({ ...repo, usage: '' })).toBe('English')
  expect(detail({ ...repo, usage: '', description: null })).toBe('暂无仓库简介')
  expect(posterLabels(sheet).date).toContain('15')
  expect(rankingText(sheet)).toContain('本周新增 Star +7 · 总 Star 123456')
  expect(rankingText({ ...sheet, mode: 'fork', period: 'all', language: null })).toContain('Fork 数 20')
  expect(posterLabels({ ...sheet, mode: 'new', start: '2026-12-01', end: '2026-12-07' }).date).toMatch(
    /12\/0?7$/,
  )
})
test('只接受指定 GitHub 主机路径，查询保留加号和时区', () => {
  const url = 'https://github.com/search?q=C%2B%2B%20created%3A2026-01-01T01%3A00%3A00%2B08%3A00'
  expect(publicLink(url, 'search')).toBe(url)
  expect(publicLink(url, 'api')).toBeUndefined()
  expect(publicLink(url, 'trend')).toBeUndefined()
  for (const link of [
    'http://github.com/search',
    'https://github.com:8080/search',
    'https://u@github.com/search',
    'https://github.com/search#x',
    'https://github.com/other',
    'bad',
  ])
    expect(publicLink(link, 'search')).toBeUndefined()
})
