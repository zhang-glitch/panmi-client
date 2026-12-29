import { test, expect } from 'vitest'
import { filters } from '@/views/portal/github/filters'
test('非法组合回到对应来源默认值，旧周期不携带 V2 参数', () => {
  expect(filters(true, { mode: 'fork', language: 'bad' }).params.toString()).toBe(
    'mode=trend&period=weekly&language=all',
  )
  expect(
    filters(false, { mode: 'active', period: 'today', language: 'go' }).params.toString(),
  ).toBe('mode=active&period=day7')
  expect(filters(false, { mode: 'total' }).params.toString()).toBe('mode=total&period=all')
})
