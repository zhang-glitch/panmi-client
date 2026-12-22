import { expect, test, vi } from 'vitest'
import { requestId } from '@/utils/requestId'

test('正常和局域网预览环境均可生成独立的 UUID v4', () => {
  const format = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
  expect(requestId()).toMatch(format)
  const getRandomValues = crypto.getRandomValues.bind(crypto)
  vi.stubGlobal('crypto', { getRandomValues })
  const id = requestId()
  expect(id).toMatch(format)
  expect(requestId()).not.toBe(id)
})
