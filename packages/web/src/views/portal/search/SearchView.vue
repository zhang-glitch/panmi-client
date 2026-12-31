<script setup lang="ts">
import RetryNote from '@/components/RetryNote.vue'
import BackToTop from '@/components/BackToTop.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSearchReturn } from './composables/useSearchReturn'
import { computed, reactive, ref, useTemplateRef, watch, onActivated, onDeactivated } from 'vue'
import { useVirtualLayout } from '@/modules/records/useVirtualLayout'
import { useRouter, useRoute } from 'vue-router'
import type { SearchQuery } from '@/api/search'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/modules/search/SearchBox.vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import SearchResultPage from './components/SearchResultPage.vue'
import { write } from '@/utils/storage'
import SearchFilters from './components/SearchFilters.vue'
import { parseSearchQuery, titlePattern } from './query'
import { useSearchResults } from './composables/useSearchResults'

const site = useSiteStore()
const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const query = reactive(parseSearchQuery(route.query))
const highlight = computed(() => titlePattern(query.keyword))
const sentinel = useTemplateRef<HTMLElement>('sentinel')
const automatic = typeof IntersectionObserver !== 'undefined'
const results = useSearchResults(query, sentinel, () => site.drives.map((d) => d.code))
const {
  rows,
  pages,
  paged,
  total,
  typeCounts,
  grouped,
  filtering,
  partial,
  loading,
  slow,
  error,
  cursor,
  load,
} = results
// 非分组列表只需要判断是否有内容、是否启用虚拟化，不为每次续页展开所有摘要。
const hasRows = computed(() => pages.value.length > 0)
const long = computed(() => pages.value.reduce((count, page) => count + page.length, 0) > 60)
const layout = useVirtualLayout(useTemplateRef<HTMLElement>('resultArea'), () => long.value)
// 分组顺序跟随站点配置，组内沿用服务端排序。配置尚未加载时也保留全部结果。
const sections = computed(() => {
  if (!grouped.value) return pages.value.map((items) => ({ code: '', items }))
  const groups = new Map<string, typeof rows.value>(
    [...groupOrder.value, ...site.drives.map((d) => d.code)].map((code) => [code, []]),
  )
  for (const row of rows.value) {
    const group = groups.get(row.type)
    if (group) group.push(row)
    else groups.set(row.type, [row])
  }
  return Array.from(groups, ([code, items]) => ({ code, items })).filter((group) => group.items.length)
})
const { running, interrupted, groupOrder, waiting } = results
const { state: renewal, apply: showFresh } = results.refresh
const showNotice = computed(
  () => renewal.value === 'failed' || renewal.value === 'ready' || renewal.value === 'retrying',
)
const { remember, restore, cancel, trackFocus, releaseFocus } = useSearchReturn(results)
const viewed = ref(new Set<string>())
function details(id: string) {
  viewed.value.add(id)
  remember(id)
  router.push('/resource/' + encodeURIComponent(id))
}
let active = false
const box = useTemplateRef<InstanceType<typeof SearchBox>>('box')
// 关键词清空时，筛选先保存在本页，避免将旧结果伪装成新查询。
const pendingFilters = ref<Partial<SearchQuery>>({})
const selectedFilters = computed(() => ({ ...query, ...pendingFilters.value }))
const pending = computed(() => Object.keys(pendingFilters.value).length > 0)
function filter(patch: Partial<SearchQuery>) {
  const keyword = box.value?.keywordDraft()
  const next = { ...selectedFilters.value, ...patch }
  // 对比合并后的完整条件，改回原值就撤销暂存，无需重新加载列表。
  if (
    (!keyword || keyword === query.keyword) &&
    next.type[0] === query.type[0] &&
    next.range === query.range &&
    next.sort === query.sort
  ) {
    if (pending.value) pendingFilters.value = {}
    return
  }
  if (!keyword) {
    pendingFilters.value = { ...pendingFilters.value, ...patch }
    box.value?.focus()
    return
  }
  navigate({ ...patch, keyword })
}

let owner = session.user?.id
const replacing = computed(() => loading.value && !cursor.value && hasRows.value)
const lastKey = ref('')

function navigate(patch: Partial<SearchQuery>) {
  cancel()
  const { type, ...filters } = { ...selectedFilters.value, ...patch }
  const target = { name: 'search', query: { ...filters, type: type[0] } }
  pendingFilters.value = {}
  if (router.resolve(target).fullPath === route.fullPath) load(true, true, true)
  else router.push(target)
}

function submit(keyword: string) {
  // 主动提交同词也应重查，不走筛选回看缓存。
  results.forget()
  navigate({ keyword })
}

// 同一身份从详情返回时，保留已经取回的分页和滚动位置。
function sync() {
  if (!active || route.name !== 'search') return
  const key = JSON.stringify([history.state?.position, route.fullPath, session.user?.id])
  const next = parseSearchQuery(route.query)
  if (!next.keyword) {
    router.replace('/')
    return
  }
  const refresh = key !== lastKey.value
  if (refresh) pendingFilters.value = {}
  lastKey.value = key
  write('panmi-visited', '1')
  const retain = owner === session.user?.id && next.keyword === query.keyword
  if (!retain) viewed.value.clear()
  owner = session.user?.id
  // 详情返回时复用原筛选数组，保留已选网盘的横向滚动位置。
  if (refresh) Object.assign(query, next)
  // 浏览器回退再前进会复用同一历史位置，此时 refresh 为假，但输入框仍可能留着离开前的草稿。
  box.value?.sync()
  restore(refresh, retain)
}
onActivated(() => {
  active = true
  sync()
})
onDeactivated(() => {
  active = false
  cancel()
})
watch(() => [route.fullPath, session.user?.id], sync, { flush: 'post' })

function returnHome() {
  // 上一条恰好是首页时复用原有历史位置，避免再次搜索同词时重复请求。
  if (history.state?.back === '/') router.back()
  else router.push('/')
}
</script>

<template>
  <div class="results wrap">
    <SearchFilters
      :query="selectedFilters"
      :total
      :type-counts="typeCounts"
      :filtering
      :partial
      @change="filter"
    >
      <div class="find stuck">
        <button class="plain" @click="returnHome" aria-label="返回首页" title="返回首页">
          <AppIcon name="back" />
        </button>
        <SearchBox ref="box" :key="lastKey" :keyword="query.keyword" @search="submit" />
      </div>
      <template #actions>
        <BackToTop v-if="route.name === 'search'" />
      </template>
      <template #renew>
        <div v-if="showNotice" class="search-renew" role="status">
          <span v-if="renewal === 'ready'">搜索结果有变化</span>
          <span v-else-if="renewal === 'failed'">更新失败，已保留原结果</span>
          <span v-else>正在重新获取结果…</span>
          <button
            type="button"
            :class="renewal === 'ready' ? 'link' : 'quiet'"
            :aria-disabled="renewal === 'retrying'"
            @click="showFresh"
          >
            <AppIcon v-if="renewal !== 'ready'" name="retry" :size="16" />
            {{ renewal === 'ready' ? '查看最新' : '重试' }}
          </button>
        </div>
      </template>
      <template #pending>
        <p v-if="pending" class="pending-filters" role="status">
          筛选将在下次搜索时生效。当前结果来自「{{ query.keyword }}」。
          <button class="link" @click="pendingFilters = {}">撤销筛选</button>
        </p>
      </template>
    </SearchFilters>
    <div
      class="refresh-region"
      :class="{ filtering, 'result-list': hasRows && !grouped }"
      :aria-busy="replacing"
    >
      <BrandLoading class="refresh-progress" v-if="replacing && !filtering" fill>
        {{ slow ? '仍在等待来源返回…' : '正在搜索…' }}
      </BrandLoading>
      <section
        v-if="hasRows"
        :inert="replacing || undefined"
        id="resultArea"
        ref="resultArea"
        :class="{ grouped }"
        aria-label="搜索结果"
        @focusin="trackFocus"
        @focusout="releaseFocus"
      >
        <div
          v-for="section in sections"
          :key="section.items[0].id"
          :class="section.code ? 'drive-group' : 'page-wrap'"
        >
          <header
            v-if="section.code"
            class="drive-heading"
            :class="'drive-' + section.code"
            :data-drive="section.code"
          >
            <AppIcon name="cloud" :size="19" />
            <h2>{{ site.driveLabel(section.code) }}</h2>
            <small>{{ typeCounts?.[section.code] }}</small>
            <button
              v-if="typeCounts && typeCounts[section.code] > section.items.length"
              class="link"
              :aria-label="'查看全部' + site.driveLabel(section.code)"
              @click="filter({ type: [section.code] })"
            >
              查看全部
              <AppIcon name="arrow" :size="16" />
            </button>
          </header>
          <SearchResultPage
            :items="section.items"
            :long
            :layout
            :highlight="highlight"
            :viewed="viewed"
            @details="details"
          />
        </div>
      </section>
      <div
        v-if="!replacing && !showNotice"
        class="end"
        :class="{
          'initial-search': !hasRows && (loading || !!error || interrupted),
          'page-tail': cursor || (hasRows && !grouped),
        }"
        role="status"
      >
        <div v-if="renewal === 'restart'" class="retry-note">
          <span>翻页已过期</span>
          <button class="quiet page-retry" @click="showFresh">
            <AppIcon name="retry" :size="16" />
            从第一页重新浏览
          </button>
        </div>
        <template v-else-if="loading || (waiting && running && !error && !interrupted)">
          <BrandLoading v-if="!filtering" :compact="hasRows" :fill="!hasRows">
            {{ slow ? '仍在等待来源返回…' : hasRows ? '加载中…' : '正在搜索…' }}
          </BrandLoading>
        </template>
        <RetryNote
          v-else-if="error"
          :message="error"
          :fill="!hasRows"
          @retry="hasRows && !cursor ? results.renew() : load(!cursor, true)"
        />
        <RetryNote
          v-else-if="interrupted"
          message="搜索进度更新中断"
          :fill="!hasRows"
          @retry="results.retryProgress()"
        >
          <button v-if="cursor" class="quiet" @click="load()">加载更多</button>
        </RetryNote>
        <template v-else-if="cursor">
          <span
            v-if="automatic && !waiting"
            ref="sentinel"
            class="page-trigger"
            aria-hidden="true"
          ></span>
          <button v-else class="quiet" :disabled="!!renewal" @click="load()">加载更多</button>
        </template>
        <span v-else-if="paged && hasRows && !grouped && !running" class="page-finished">
          没有更多了
        </span>
        <EmptyState
          v-else-if="!hasRows && !running"
          :title="partial ? '暂未找到相关资料' : '没有找到相关资料'"
          :detail="partial ? '部分来源暂未返回，可稍后重试。' : undefined"
        >
          <button
            v-if="query.type.length || query.range !== 'all' || query.sort !== 'latest'"
            class="quiet"
            @click="filter({ type: [], range: 'all', sort: 'latest' })"
          >
            清空筛选
          </button>
        </EmptyState>
      </div>
    </div>
  </div>
</template>

<style src="./search.css"></style>
