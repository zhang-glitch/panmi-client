import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { deleteSubmission, getSubmissions, type Submission } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'
import { useRecords } from '@/modules/records/useRecords'

export function useSubmissions() {
  const ask = useConfirm()
  const session = useSessionStore()
  const cache = session.accountCache
  const records = useRecords(getSubmissions, cache.submissions)
  const { rows, refilter } = records
  const editing = ref<Submission>()
  const deleting = ref('')
  const failure = ref('')
  async function remove(entry: Submission) {
    if (!(await ask('确认删除这条投稿？删除后将移除全部版本和相关收藏，无法撤销。', '删除投稿'))) return
    deleting.value = entry.id
    failure.value = ''
    try {
      await cache.change(['submissions', 'favorites'], deleteSubmission(entry))
      if (entry.visible) session.catalogRevision++
      rows.value = rows.value.filter((item) => item.id !== entry.id)
    } catch (e) {
      failure.value = errorMessage(e)
    } finally {
      deleting.value = ''
    }
  }
  // 重审可能改变列表次序和候选内容，重新取首屏以同步服务端状态。
  function saved() {
    if (session.isAdmin && editing.value?.visible) session.catalogRevision++
    editing.value = undefined
    refilter()
  }

  return { ...records, editing, deleting, failure, remove, saved }
}
