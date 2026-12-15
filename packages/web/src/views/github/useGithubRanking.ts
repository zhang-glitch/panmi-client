import { ref, computed, watch } from 'vue'
import { type Repository, getRanking } from '@/api/github'
import { errorMessage } from '@/api/http'
import { useSiteStore } from '@/stores/site'

/** 榜单由公开配置决定。切换或重试后，旧榜单即使迟到也不能覆盖当前内容。 */
export function useGithubRanking() {
  const site = useSiteStore()
  const boards = computed(() => site.config?.tools.githubBoards ?? [])
  const selected = ref('')
  const board = computed(() => boards.value.find((b) => b.id === selected.value) ?? boards.value[0])
  const repositories = ref<Repository[]>([])
  const loading = ref(false)
  const warning = ref('')
  const error = ref('')
  const attempt = ref(0)

  watch(
    [board, attempt],
    async ([current], _, cleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      cleanup(() => controller.abort())
      repositories.value = []
      warning.value = error.value = ''
      loading.value = !!current
      if (!current) return
      try {
        const result = await getRanking(current.id, signal)
        if (signal.aborted) return
        repositories.value = result.items
        warning.value = result.partial ? '仅显示部分结果' : result.stale ? '正在展示缓存榜单' : ''
      } catch (e) {
        if (!signal.aborted) error.value = errorMessage(e)
      } finally {
        if (!signal.aborted) loading.value = false
      }
    },
    { immediate: true },
  )

  return { boards, board, selected, repositories, loading, warning, error, retry: () => attempt.value++ }
}
