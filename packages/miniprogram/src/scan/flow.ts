import type { ScanDecision } from '@panmi/shared'
import { readScene, view, type Action, type Outcome, type Phase } from './state'
interface Adapter {
  login(): Promise<string>
  send(input: ScanDecision, done: (result: Outcome) => void): { abort(): void }
}
// 场景与临时 code 只保留在本页闭包。打开页面只展示确认，两个按钮共用互斥提交。
export function scanFlow(
  raw: string | undefined,
  enabled: boolean,
  api: Adapter,
  render: (data: ReturnType<typeof view>) => void,
) {
  const scene = readScene(raw)
  let active = true
  let task: { abort(): void } | undefined
  let phase: Phase = scene ? (enabled ? 'pending' : 'unconfigured') : 'invalid'
  function update(next: Phase) {
    phase = next
    render(view(next))
  }
  update(phase)
  async function decide(action: Action) {
    if (!active || !view(phase).actionable) return
    update('busy')
    try {
      const code = await api.login()
      if (!active) return
      task = api.send({ scene, code, action }, (result) => {
        if (!active) return
        task = undefined
        update(result === 'accepted' ? (action === 'confirm' ? 'confirmed' : 'cancelled') : result)
      })
    } catch {
      if (active) update('failed')
    }
  }
  function dispose() {
    active = false
    task?.abort()
  }
  return { decide, dispose }
}
