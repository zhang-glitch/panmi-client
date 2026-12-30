import type { Submission } from '@/api/tools'

// 新版审核期间原版可以继续展示。列表圆点始终表示当前稿件的审核状态。
export function submissionTone(entry: Pick<Submission, 'status' | 'visible'>) {
  if (entry.status === 'pending') return 'warning'
  if (entry.status === 'rejected') return 'error'
  return entry.visible ? 'success' : 'default'
}
