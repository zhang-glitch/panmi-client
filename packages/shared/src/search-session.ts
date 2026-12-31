type Frame = { remainingMs: number; running?: boolean; progressVersion?: string }
type Phase = 'idle' | 'running' | 'interrupted' | 'manual' | 'complete' | 'expired'

// 系统时间可补足休眠，但回拨后的校准量不能充当经过时间。
// 用单调时钟和已触发的相对定时器推进时间，系统读数只作绝对下限。
const ticks = () => globalThis.performance?.now?.()
class SearchClock {
  private tick = ticks()
  private time = Date.now()

  now(minimum = 0) {
    const tick = ticks()
    const elapsed =
      tick === undefined || this.tick === undefined ? 0 : Math.floor(tick) - Math.floor(this.tick)
    this.time = Math.max(minimum, Date.now(), this.time + Math.max(0, elapsed))
    this.tick = tick
    return this.time
  }

  // 无单调时钟时，即使不再轮询，也由一次性定时器保证原截止时间生效。
  alarm(deadline: number) {
    if (this.tick !== undefined || deadline <= this.time) return
    return setTimeout(() => {
      this.time = Math.max(this.time, deadline)
    }, deadline - this.time)
  }
}

// 只保存当前一轮的时间和进度状态，传输、取消与页面渲染由各端负责。
export class SearchSession {
  readonly clock = new SearchClock()
  progressVersion?: string
  private expiryTimer?: ReturnType<typeof setTimeout>
  private progressTimer?: ReturnType<typeof setTimeout>
  phase: Phase = 'idle'
  expiresAt = 0
  until = 0

  get expired() {
    return this.clock.now() >= this.expiresAt
  }
  get interrupted() {
    return this.phase === 'interrupted' || this.phase === 'manual'
  }

  clear(reason: 'idle' | 'expired' = 'idle') {
    clearTimeout(this.expiryTimer)
    clearTimeout(this.progressTimer)
    this.expiresAt = this.until = 0
    this.progressVersion = undefined
    this.phase = reason
  }
  private setExpiry(deadline: number) {
    clearTimeout(this.expiryTimer)
    this.expiresAt = deadline
    this.expiryTimer = this.clock.alarm(deadline)
  }
  private startWindow() {
    clearTimeout(this.progressTimer)
    this.until = this.clock.now() + 35000
    this.progressTimer = this.clock.alarm(this.until)
  }

  // 预取首页等待用户确认时，沿用接收时计算出的期限。
  begin(page: Frame, deadline = this.clock.now() + page.remainingMs) {
    this.progressVersion = page.progressVersion
    this.setExpiry(deadline)
    if (page.running) this.startWindow()
    else clearTimeout(this.progressTimer)
    this.phase = page.running ? 'running' : 'complete'
  }
  // 续页、筛选、SSE 与轮询共用，包括计数没有改变的帧。只允许收紧已知期限。
  receive(page: Frame) {
    this.progressVersion = page.progressVersion
    const deadline = this.clock.now() + page.remainingMs
    if (deadline < this.expiresAt) this.setExpiry(deadline)
    if (this.interrupted && page.running) this.startWindow()
    if (!page.running) clearTimeout(this.progressTimer)
    this.phase = page.running ? 'running' : 'complete'
  }
  interrupt() {
    if (this.phase === 'running') this.phase = 'interrupted'
  }
  // 网络恢复和页面重新显示共用一次自动恢复机会。失败后只能手动再试。
  claimRetry(manual = false) {
    if (this.phase !== 'interrupted' && !(manual && this.phase === 'manual')) return false
    this.phase = 'manual'
    return true
  }
}
