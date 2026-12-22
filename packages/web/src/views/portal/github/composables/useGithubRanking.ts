import { ref, computed, watch, shallowRef, onActivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@panmi/shared'
import { getRanking, type Ranking } from '@/api/github'
import { errorMessage } from '@/api/http'
import { useSiteStore } from '@/stores/site'
import { filters } from '../filters'

export function useGithubRanking() {
  const site = useSiteStore()
  const router = useRouter()
  const route = useRoute()
  // 离开榜单后冻结筛选参数，避免其他页面的 query 重置海报或触发请求。
  const query = shallowRef(route.query)
  watch(
    () => route.query,
    (value) => {
      if (route.path === '/github') query.value = value
    },
  )
  const v2 = computed(() => site.config?.tools.githubRankingVersion === 2)
  const boards = computed(() =>
    (site.config?.tools.githubBoards ?? []).filter((b) => v2.value || b.source !== 'trending'),
  )
  const board = computed(() => boards.value.find((b) => b.id === query.value.board) ?? boards.value[0])
  const unavailable = computed(() => !!query.value.board && board.value?.id !== query.value.board)
  const filter = computed(() => filters(v2.value, board.value?.source === 'trending', query.value))
  const view = computed(() => (query.value.view === 'list' ? 'list' : 'poster'))
  function change(patch: Record<string, string>) {
    const id = patch.board ?? board.value.id
    const next = boards.value.find((b) => b.id === id)!
    const input = patch.board ? {} : { ...query.value, ...patch }
    const f = filters(v2.value, next.source === 'trending', input)
    router.replace({
      path: '/github',
      query: {
        board: id,
        mode: f.mode,
        ...Object.fromEntries(f.params),
        view: patch.view ?? view.value,
      },
    })
  }
  const result = shallowRef<Ranking>()
  const loading = ref(false)
  const warning = ref('')
  const error = ref('')
  const attempt = ref(0)
  let refreshAt = 0
  onActivated(() => {
    if (!loading.value && result.value && Date.now() >= refreshAt) attempt.value++
  })
  // 只监听实际请求参数，视图和个人模板变化复用原数据。404 刷新配置一次，避免重试循环。
  watch(
    [() => board.value?.id, () => filter.value.params.toString(), attempt],
    async ([id, params], previous, cleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      cleanup(() => controller.abort())
      const same = id === previous[0] && params === previous[1]
      if (!same) result.value = undefined
      warning.value = error.value = ''
      loading.value = !!id
      if (!id) return
      try {
        const data = await getRanking(id, signal, new URLSearchParams(params))
        if (signal.aborted) return
        refreshAt = Date.now() + 60_000
        result.value = {
          ...data,
          mode: v2.value ? filter.value.mode : filter.value.period === 'all' ? 'total' : 'new',
        }
        warning.value = data.partial ? '仅显示部分结果' : data.stale ? '正在展示缓存榜单' : ''
      } catch (e) {
        if (signal.aborted) return
        if (result.value && (!(e instanceof ApiError) || e.status >= 500)) {
          warning.value = '更新失败，仍显示上次榜单'
          return
        }
        result.value = undefined
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.status === 404) await site.load()
        if (e instanceof ApiError && e.status === 400) error.value = '请检查榜单筛选条件'
      } finally {
        if (!signal.aborted) loading.value = false
      }
    },
    { immediate: true },
  )
  return {
    boards,
    board,
    view,
    filter,
    change,
    unavailable,
    result,
    loading,
    warning,
    error,
    retry: () => attempt.value++,
  }
}
