import type { Sheet } from '@/modules/github/poster/geometry'
export const repo = {
  name: 'board',
  owner: 'abc',
  url: 'https://github.com/abc/board',
  usage: '用途',
  description: 'English',
  stars: 123456,
  periodStars: 7,
  forks: 20,
  avatarUrl: '/avatar',
}
export const sheet: Sheet = {
  id: 'weekly',
  name: '趋势',
  template: 'launch',
  mode: 'trend',
  period: 'weekly',
  language: 'python',
  start: null,
  end: null,
  fetchedAt: '2026-12-14T19:00:00Z',
  items: [repo],
  stale: false,
  partial: false,
  links: { web: 'https://github.com/trending/python?since=weekly', api: null },
}
