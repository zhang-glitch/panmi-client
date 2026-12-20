import { useConfirm } from '@/components/useConfirm'
import { ref, shallowRef } from 'vue'
import { inspectReport, resolveReport, type Report, type Resolution } from '@/api/admin/reports'
import { useModeration } from '@/modules/admin/useModeration'

export const actions = { hide: '隐藏资源', delete: '删除资源', ignore: '忽略举报' }
export function useResolution(report: Report, done: (message: string) => void) {
  const ask = useConfirm()
  const { execute, busy, error, stale } = useModeration()
  const reason = ref('')
  const action = ref<Resolution | ''>('')
  // 只在当前弹窗保留链接，不合并到列表、路由或持久化状态。
  const link = shallowRef<Awaited<ReturnType<typeof inspectReport>>>()
  function inspect() {
    return execute(async (signal) => {
      const result = await inspectReport(report.id, signal)
      if (signal.aborted) return
      if (result.report.id !== report.id || result.report.status !== 'pending') {
        stale.value = true
        error.value = '举报状态已变化，请刷新后核对'
        return
      }
      link.value = result
    })
  }
  async function submit() {
    const choice = action.value
    if (!choice || !reason.value || stale.value) return
    if (choice === 'delete' && !(await ask('确定删除该资源并结案？此操作不可撤销。', '删除并结案')))
      return
    // 写入失败也要先收起敏感信息，防止权限或状态变化后继续展示。
    link.value = undefined
    return execute(async (signal) => {
      const result = await resolveReport(report.id, choice, reason.value)
      if (!signal.aborted) done(result.result || '举报已处理')
    })
  }
  return { busy, error, stale, reason, action, link, inspect, submit }
}
