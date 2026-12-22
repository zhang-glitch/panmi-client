import { expect, test, vi } from 'vitest'
import { nextSigninReset } from '../src'

test('北京时间跨年零点前后属于不同签到日', () => {
  const midnight = Date.parse('2027-01-01T00:00:00+08:00')
  expect(nextSigninReset(midnight - 1)).toBe(midnight)
  const clock = vi.spyOn(Date, 'now').mockReturnValue(midnight)
  try {
    expect(nextSigninReset()).toBe(midnight + 86_400_000)
  } finally {
    clock.mockRestore()
  }
})
