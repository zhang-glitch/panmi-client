import { expect, test, vi } from 'vitest'
import { withCancellation } from '@/api/cancellation'

test('已取消的上游同步生效，异常时也释放超时器和监听器', async () => {
  vi.useFakeTimers()
  try {
    const parent = new AbortController()
    const remove = vi.spyOn(parent.signal, 'removeEventListener')
    await expect(
      withCancellation([parent.signal, AbortSignal.abort()], 100, async (signal) => {
        expect(signal.aborted).toBe(true)
        throw new Error('cancelled')
      }),
    ).rejects.toThrow('cancelled')
    expect(remove).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

test('超时标记与用户取消分离，已完成的请求不被后续取消', async () => {
  vi.useFakeTimers()
  try {
    const done = await withCancellation([], 30, async (signal) => signal)
    const slow = withCancellation(
      [],
      30,
      (signal) =>
        new Promise<DOMException>((resolve) => {
          signal.addEventListener('abort', () => resolve(signal.reason))
        }),
    )
    await vi.advanceTimersByTimeAsync(30)
    expect((await slow).name).toBe('TimeoutError')
    expect(done.aborted).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})
