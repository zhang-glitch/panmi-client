import { computed, onMounted, ref } from 'vue'
import { getHotKeywords } from '@/api/search'
import { useSiteStore } from '@/stores/site'

export function useHotKeywords() {
  const hot = ref<string[]>([])
  const site = useSiteStore()
  onMounted(async () => {
    try {
      hot.value = (await getHotKeywords()).items
    } catch {
      /* 配置中的热词可在统计服务不可用时展示。 */
    }
  })

  return computed(() => (hot.value.length ? hot.value : site.config?.site.hotKeywords || []))
}
