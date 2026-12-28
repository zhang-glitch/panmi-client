import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUnlocked } from '@/api/resource'
import { useSessionStore } from '@/stores/session'
import { useRecords } from '@/modules/records/useRecords'

export function useUnlocked() {
  const router = useRouter()
  const route = useRoute()
  const keyword = ref(typeof route.query.keyword === 'string' ? route.query.keyword : '')
  // 防抖期间若用户触发续页，旧游标仍须配合原查询词。
  let appliedKeyword = keyword.value
  const records = useRecords(
    (cursor, signal) => getUnlocked(cursor, signal, appliedKeyword),
    useSessionStore().accountCache.unlocked,
    () => appliedKeyword,
  )
  // 替换当前历史项，复看返回仍保留筛选，同时避免为每次按键增加一条浏览历史。
  watch(keyword, (value, _, cleanup) => {
    const timer = setTimeout(() => {
      router.replace({ path: '/account', query: { tab: 'unlocked', keyword: value || undefined } })
      appliedKeyword = value
      records.refilter()
    }, 250)
    cleanup(() => clearTimeout(timer))
  })

  return { ...records, keyword }
}
