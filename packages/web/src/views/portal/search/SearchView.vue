<script setup lang="ts">
import BackToTop from '@/components/BackToTop.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSearchReturn } from './composables/useSearchReturn'
import { computed, reactive, ref, useTemplateRef, watch, onActivated, onDeactivated } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { SearchQuery } from '@/api/search'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/modules/search/SearchBox.vue'
import { useSessionStore } from '@/stores/session'
import SearchResultPage from './components/SearchResultPage.vue'
import { write } from '@/utils/storage'
import SearchFilters from './components/SearchFilters.vue'
import { parseSearchQuery, titlePattern } from './query'
import { useSearchResults } from './composables/useSearchResults'

const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const query = reactive(parseSearchQuery(route.query))
const highlight = computed(() => titlePattern(query.keyword))
const sentinel = useTemplateRef<HTMLButtonElement>('sentinel')
const results = useSearchResults(query, sentinel)
const { rows, pages, partial, loading, slow, error, cursor, load } = results
const { checking, applying, added, notice, apply } = results.updates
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
  if (!keyword) {
    pendingFilters.value = { ...pendingFilters.value, ...patch }
    box.value?.focus()
    return
  }
  // 在网盘面板里取消后重新勾选同一组，不重新请求或跳回首屏。
  const types = patch.type
  if (
    keyword === query.keyword &&
    !pending.value &&
    types &&
    patch.range === undefined &&
    patch.sort === undefined &&
    types.length === query.type.length &&
    types.every((code) => query.type.includes(code))
  )
    return
  navigate({ ...patch, keyword })
}

let owner = session.user?.id
const replacing = computed(() => loading.value && !cursor.value && !!rows.value.length)
const lastKey = ref('')

function navigate(patch: Partial<SearchQuery>) {
  cancel()
  const target = { name: 'search', query: { ...selectedFilters.value, ...patch } }
  pendingFilters.value = {}
  if (router.resolve(target).fullPath === route.fullPath) load(true, true)
  else router.push(target)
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

// 同一路由换关键词会复用本页实例，所以跟随路由重新读取来路。
const canReturn = computed(() => {
  void route.fullPath
  return !!history.state?.back
})
function back() {
  if (canReturn.value) router.back()
  else router.push('/')
}
</script>

<template>
  <div class="results wrap">
    <SearchFilters :query="selectedFilters" @change="filter">
      <div class="find stuck">
        <button class="plain" @click="back" :aria-label="canReturn ? '返回上一页' : '返回首页'">
          <AppIcon name="back" />
        </button>
        <SearchBox
          ref="box"
          :key="lastKey"
          :keyword="query.keyword"
          @search="navigate({ keyword: $event })"
        />
      </div>
      <template #actions>
        <BackToTop v-if="route.name === 'search'" />
      </template>
      <template #renew>
        <div v-if="showNotice" class="search-renew" role="status">
          <span v-if="renewal === 'ready'">搜索结果有变化</span>
          <span v-else-if="renewal === 'failed'">更新失败，已保留原结果</span>
          <span v-else>正在重新获取结果…</span>
          <button type="button" class="link" :aria-disabled="renewal === 'retrying'" @click="showFresh">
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
    <!-- 单源失败不打断浏览。仅在实际补搜或用户查看更新时显示进度和反馈。 -->
    <div class="search-update" role="status" v-if="partial && !loading && (added || checking || notice)">
      <template v-if="added">
        <span>找到 {{ added }} 条新结果</span>
        <button class="link" :disabled="loading || applying" @click="apply">
          <BrandLoading compact v-if="applying">更新中…</BrandLoading>
          <template v-else>查看更新</template>
        </button>
      </template>
      <span v-else>
        <BrandLoading compact v-if="checking">正在补搜…</BrandLoading>
        <template v-else>{{ notice }}</template>
      </span>
    </div>
    <div v-if="rows.length" class="refresh-region" :aria-busy="replacing">
      <BrandLoading class="refresh-progress" v-if="replacing">
        {{ slow ? '仍在等待来源返回…' : '正在搜索…' }}
      </BrandLoading>
      <section
        :inert="replacing || undefined"
        id="resultArea"
        aria-label="搜索结果"
        @focusin="trackFocus"
        @focusout="releaseFocus"
      >
        <SearchResultPage
          v-for="batch in pages"
          :key="batch[0].id"
          :items="batch"
          :long="rows.length > 60"
          :highlight="highlight"
          :viewed="viewed"
          @details="details"
        />
      </section>
    </div>
    <div
      v-if="!replacing && !showNotice"
      class="end"
      :class="{ 'initial-search': loading && !rows.length }"
      role="status"
    >
      <div v-if="renewal === 'restart'" class="retry-note">
        <span>翻页已过期</span>
        <button class="quiet" @click="showFresh">
          <AppIcon name="retry" :size="16" />
          从第一页重新浏览
        </button>
      </div>
      <template v-else-if="loading">
        <BrandLoading :compact="!!rows.length">
          {{ slow ? '仍在等待来源返回…' : rows.length ? '加载更多…' : '正在搜索…' }}
        </BrandLoading>
      </template>
      <div v-else-if="error" class="retry-note" role="alert">
        <span>{{ error }}</span>
        <button class="quiet" @click="rows.length && !cursor ? results.renew() : load(!cursor)">
          <AppIcon name="retry" :size="16" />
          重试
        </button>
      </div>
      <button v-else-if="cursor" ref="sentinel" :disabled="!!renewal" @click="load()">加载更多</button>
      <template v-else-if="rows.length">没有更多了</template>
      <EmptyState
        v-else-if="!checking && !added"
        :title="partial ? '暂未找到相关资料' : '没有找到相关资料'"
        detail="试试其他关键词或筛选条件"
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
</template>

<style src="./search.css"></style>
