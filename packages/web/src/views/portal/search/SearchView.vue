<script setup lang="ts">
import { useSearchReturn } from './composables/useSearchReturn'
import { reactive, ref, useTemplateRef, watch, onActivated, onDeactivated } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { SearchQuery } from '@/api/search'
import AppIcon from '@/components/AppIcon.vue'
import SearchBox from '@/modules/search/SearchBox.vue'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import SearchResultItem from './components/SearchResultItem.vue'
import { write } from '@/utils/storage'
import SearchFilters from './components/SearchFilters.vue'
import { parseSearchQuery } from './query'
import { useSearchResults } from './composables/useSearchResults'

const site = useSiteStore()
const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const query = reactive(parseSearchQuery(route.query))
const sentinel = useTemplateRef<HTMLButtonElement>('sentinel')
const results = useSearchResults(query, sentinel)
const { rows, partial, loading, slow, error, cursor, load } = results
const { checking, applying, added, notice, apply } = results.updates
const { remember, restore, cancel } = useSearchReturn(results)
function details(id: string) {
  remember(id)
  router.push('/resource/' + encodeURIComponent(id))
}
let active = false
// 新查询重建输入框，避免缓存页面把未提交的草稿带到同词搜索或新筛选结果中。
const lastKey = ref('')

function navigate(patch: Partial<SearchQuery>) {
  cancel()
  const target = { name: 'search', query: { ...query, ...patch } }
  if (router.resolve(target).fullPath === route.fullPath) load(true)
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
  lastKey.value = key
  write('panmi-visited', '1')
  Object.assign(query, next)
  restore(refresh)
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
</script>

<template>
  <div class="results wrap">
    <div class="find stuck">
      <button class="plain" @click="router.push('/')" aria-label="返回首页">
        <AppIcon name="back" />
      </button>
      <SearchBox :key="lastKey" :keyword="query.keyword" @search="navigate({ keyword: $event })" />
    </div>
    <SearchFilters :query="query" @change="navigate" />
    <div class="search-update" role="status" v-if="partial">
      <template v-if="added">
        <span>找到 {{ added }} 条新结果</span>
        <button class="link" :disabled="loading || applying" @click="apply">
          {{ applying ? '更新中…' : '查看更新' }}
        </button>
      </template>
      <span v-else-if="checking">部分来源暂未返回，正在补搜…</span>
      <template v-else>
        <span>{{ notice || '部分来源暂未返回，可稍后重试' }}</span>
        <button class="link" @click="load(true)">重新搜索</button>
      </template>
    </div>
    <section id="resultArea" aria-label="搜索结果">
      <SearchResultItem
        v-for="row in rows"
        :key="row.id"
        :resource="row"
        :drive="site.driveLabel(row.type)"
        :unlocked="!!session.user && (row.isUnlocked || session.unlocked.has(row.id))"
        @details="details(row.id)"
      />
      <template v-if="loading && !rows.length">
        <div v-for="i in 3" :key="i" class="skeleton"></div>
      </template>
    </section>
    <div class="end" role="status">
      <template v-if="loading">{{ slow ? '仍在等待来源返回…' : '加载中…' }}</template>
      <template v-else-if="error">
        {{ error }}
        <button class="link" @click="load(!cursor)">重试</button>
      </template>
      <button v-else-if="cursor" ref="sentinel" @click="load()">加载更多</button>
      <!-- 来源尚未全部返回时，空列表只显示上方的重试或更新提示。 -->
      <template v-else-if="!partial || rows.length">
        {{ rows.length ? '没有更多了' : '没有找到相关资料，试试其他关键词或筛选条件' }}
        <button
          v-if="!rows.length && (query.type.length || query.range !== 'all' || query.sort !== 'latest')"
          class="link"
          @click="navigate({ type: [], range: 'all', sort: 'latest' })"
        >
          清空筛选
        </button>
      </template>
    </div>
  </div>
</template>

<style src="./search.css"></style>
