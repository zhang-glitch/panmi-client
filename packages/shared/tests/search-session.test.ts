import { expect, it, vi } from 'vitest'
import { SearchSession } from '../src'
it('凭证只缩短，切换任务独立计时，预取页不从点击时间续期', () => {
  vi.useFakeTimers()
  try {
    const s = new SearchSession()
    expect(s.phase).toBe('idle')
    expect(s.claimRetry()).toBe(false)
    const now = Date.now()
    s.begin({ remainingMs: 280000, running: true })
    vi.advanceTimersByTime(2000)
    s.receive({ remainingMs: 300000, running: true })
    expect(s.expiresAt).toBe(now + 280000)
    s.receive({ remainingMs: 0 })
    expect(s.expired).toBe(true)
    expect(s.phase).toBe('complete')
    s.interrupt()
    expect(s.claimRetry(true)).toBe(false)
    s.begin({ remainingMs: 280000 }, now + 280000)
    expect(s.expiresAt).toBe(now + 280000)
    expect(s.phase).toBe('complete')
    s.clear('expired')
    expect(s.expired).toBe(true)
    s.clear()
    expect(s.phase).toBe('idle')
  } finally {
    vi.useRealTimers()
  }
})

it('无单调时钟时缩短期限、换任务和停止均取消旧定时器', () => {
  vi.useFakeTimers()
  vi.stubGlobal('performance', undefined)
  try {
    const s = new SearchSession()
    const start = Date.now()
    s.begin({ running: true, remainingMs: 280000 })
    expect(vi.getTimerCount()).toBe(2)
    vi.setSystemTime(start - 300000)
    s.receive({ running: true, remainingMs: 2000 })
    expect(vi.getTimerCount()).toBe(2)
    vi.advanceTimersByTime(1999)
    expect(s.expired).toBe(false)
    vi.advanceTimersByTime(1)
    expect(s.expired).toBe(true)
    s.begin({ running: false, remainingMs: 50000 })
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(34000)
    expect(s.expired).toBe(false)
    s.begin({ running: true, remainingMs: 0 })
    expect(s.expired).toBe(true)
    s.clear()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})

it.each([0, -1, -3000, -5000, -150000])('无高精度时钟时，回拨后校准至残差 %i 毫秒不重复累计', (skew) => {
  vi.useFakeTimers()
  vi.stubGlobal('performance', undefined)
  try {
    const start = Date.now()
    const s = new SearchSession()
    s.begin({ remainingMs: 295000, running: true })
    for (let i = 1; i <= 14; i++) {
      const due = s.clock.now() + 2500
      if (i === 2) vi.setSystemTime(Date.now() - 300000)
      vi.advanceTimersByTime(2500)
      if (i === 6) vi.setSystemTime(start + i * 2500 + skew)
      expect(s.clock.now(due)).toBe(start + i * 2500)
      expect(s.expired).toBe(false)
    }
    expect(s.clock.now()).toBe(s.until)
    vi.advanceTimersByTime(259999)
    expect(s.expired).toBe(false)
    vi.advanceTimersByTime(1)
    expect(s.expired).toBe(true)
    s.clear()
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})

it('系统时间回拨后再校准，已用时间不重复累计', () => {
  vi.useFakeTimers()
  try {
    const start = Date.now()
    const session = new SearchSession()
    session.begin({ running: true, remainingMs: 295000 })
    vi.advanceTimersByTime(5000)
    vi.setSystemTime(Date.now() - 300000)
    vi.advanceTimersByTime(10000)
    expect(session.clock.now()).toBe(start + 15000)
    vi.setSystemTime(start + 15000)
    expect(session.clock.now()).toBe(start + 15000)
    expect(session.expired).toBe(false)
    vi.advanceTimersByTime(20000)
    expect(session.clock.now()).toBe(session.until)
  } finally {
    vi.useRealTimers()
  }
})
it('中断后只自动恢复一次，失败可手动恢复，终态不能重启', () => {
  const s = new SearchSession()
  const p = { remainingMs: 300000, running: true }
  s.begin(p)
  s.interrupt()
  expect(s.interrupted).toBe(true)
  expect(s.claimRetry()).toBe(true)
  s.interrupt()
  expect(s.claimRetry()).toBe(false)
  expect(s.claimRetry(true)).toBe(true)
  s.receive(p)
  expect(s.phase).toBe('running')
  s.interrupt()
  s.receive({ ...p, running: false })
  expect(s.interrupted).toBe(false)
  expect(s.phase).toBe('complete')
})

it('无高精度时钟时，定时器提供经过时间下限，回拨不续期，停止时清除进度版本', () => {
  vi.useFakeTimers()
  vi.stubGlobal('performance', undefined)
  const wall = vi.spyOn(Date, 'now').mockReturnValue(500000)
  try {
    const session = new SearchSession()
    session.begin({ remainingMs: 36000, running: true, progressVersion: 'first' })
    wall.mockReturnValue(200000)
    vi.advanceTimersByTime(35000)
    expect(session.clock.now()).toBe(session.until)
    expect(session.expired).toBe(false)
    wall.mockReturnValue(201000)
    vi.advanceTimersByTime(1000)
    expect(session.expired).toBe(true)
    session.clear()
    expect(session.progressVersion).toBeUndefined()
  } finally {
    wall.mockRestore()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
