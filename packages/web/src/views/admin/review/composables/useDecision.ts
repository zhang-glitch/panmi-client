import { computed, ref, watch } from 'vue'
import { review, visibility, type ReviewItem } from '@/api/admin/review'
import { editSubmission, deleteSubmission, type ToolInput } from '@/api/tools'
import { useSessionStore } from '@/stores/session'
import { useToolDraft, urlProblem } from '@/modules/tools/useToolDraft'
import { useModeration } from '@/modules/admin/useModeration'

export const actions = {
  approve: '通过',
  reject: '拒绝',
  hide: '隐藏',
  show: '恢复展示',
  delete: '删除',
  edit: '编辑',
}
export type Decision = keyof typeof actions

export function useDecision(
  entry: ReviewItem,
  action: Decision,
  done: (message: string, updated?: ToolInput) => void,
  focus: () => void,
) {
  const { execute, busy, error, stale } = useModeration()
  const session = useSessionStore()
  let updated: ToolInput | undefined
  const reason = ref(''),
    urlError = ref('')
  const requiresReason = action === 'reject' || action === 'hide'
  // 管理编辑优先更改已发布版本，不把尚未审核的新网址写到线上。
  const model = useToolDraft(entry.approved ?? entry.candidate)
  const dirty = computed(() => !!reason.value || model.dirty.value)
  watch(model.draft, () => {
    urlError.value = error.value = ''
  })
  async function write() {
    switch (action) {
      case 'edit':
        updated = (await editSubmission(entry, { ...model.draft, tags: model.tags.value })).approved
        return
      case 'delete':
        return deleteSubmission(entry)
      case 'approve':
      case 'reject':
        return review(entry, action, reason.value)
      case 'hide':
      case 'show':
        return visibility(entry, action === 'show', reason.value)
    }
  }
  async function submit() {
    if (stale.value || (requiresReason && !reason.value)) return
    urlError.value = ''
    if (action === 'edit' && model.validate()) {
      focus()
      return
    }
    await execute(async (signal) => {
      try {
        await session.accountCache.change(['submissions', 'favorites'], write())
      } catch (e) {
        if (signal.aborted) return
        if (action === 'edit') {
          urlError.value = urlProblem(e)
          if (urlError.value) return
        }
        throw e
      }
      if (!signal.aborted) done(actions[action] + '成功', updated)
    })
    // 判重发生在服务端，解除表单禁用后定位原输入，不自动重新提交。
    if (urlError.value) focus()
  }
  return { model, requiresReason, dirty, stale, busy, error, urlError, reason, submit }
}
