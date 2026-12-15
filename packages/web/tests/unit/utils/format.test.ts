import { test, expect } from 'vitest'
import { formatBytes, formatDate } from '@/utils/format'
test('缺失大小留空，保留零字节', () => {
  expect(formatBytes()).toBe('')
  expect(formatBytes(0)).toBe('0 B')
  expect(formatBytes(1536)).toBe('1.5 KB')
})

test('按上海时区跨日，时间缺省留空，超大文件封顶 TB', () => {
  expect(formatDate('2026-01-01T16:01:00Z')).toBe('2026/1/2')
  expect(formatDate()).toBe('')
  expect(formatBytes(1024 ** 5)).toBe('1024 TB')
})
