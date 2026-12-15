import { computed, ref, shallowRef } from 'vue'
import { users, adjust, changeStatus, type Member } from '@/api/admin/users'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
export function useMembers() {
  const keyword = ref(''),
    reason = ref(''),
    delta = ref(0),
    notice = ref('')
  let query = ''
  const list = useRecords((cursor, signal) => users(cursor, signal, query))
  const member = shallowRef<Member>()
  const action = ref('')
  const { busy, error, idempotency, run } = useAction()
  const balance = computed(() => member.value!.balance + Number(delta.value))
  function search() {
    query = keyword.value
    list.reset()
  }
  function open(row: Member, name: string) {
    member.value = row
    action.value = name
    reason.value = ''
    delta.value = 0
    notice.value = error.value = ''
  }
  function submit() {
    const target = member.value!,
      why = reason.value
    if (!confirm('确认' + action.value + ' · ' + target.nickname + '？')) return
    return run(async () => {
      if (action.value === '调整积分') {
        const change = delta.value
        const receipt = await adjust(target.id, change, why, idempotency({ id: target.id, change, why }))
        notice.value = '调整成功，交易后余额 ' + receipt.balance
      } else {
        await changeStatus(target.id, target.status === 'active' ? 'banned' : 'active', why)
        notice.value = action.value + '成功'
      }
      member.value = undefined
      // 交易回执可能来自幂等重放，当前余额须重新查询。
      list.reset()
    })
  }
  return {
    keyword,
    reason,
    delta,
    notice,
    list,
    member,
    action,
    busy,
    error,
    balance,
    search,
    open,
    submit,
  }
}
