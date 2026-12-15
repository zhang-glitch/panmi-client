<script setup lang="ts">
import { reactive, useTemplateRef, watch, onActivated, onDeactivated } from 'vue'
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
const { rows, partial, loading, slow, error, cursor, load } = useSearchResults(query, sentinel)
let active = false
let lastKey = ''

function navigate(patch: Partial<SearchQuery>) {
  const target = { name: 'search', query: { ...query, ...patch } }
  if (router.resolve(target).fullPath === route.fullPath) load(true)
  else router.push(target)
}

// 同一身份从详情返回时，保留已经取回的分页和滚动位置。
function sync() {
  if (!active || route.name !== 'search') return
  const key = route.fullPath + '|' + (session.user?.id || '')
  if (key === lastKey) return
  const next = parseSearchQuery(route.query)
  if (!next.keyword) {
    router.replace('/')
    return
  }
  lastKey = key
  write('panmi-visited', '1')
  Object.assign(query, next)
  load(true)
}
onActivated(() => {
  active = true
  sync()
})
onDeactivated(() => {
  active = false
})
watch(() => [route.fullPath, session.user?.id], sync, { flush: 'post' })
</script>

<template>
  <div class="results wrap">
    <div class="find stuck">
      <button class="plain" @click="router.push('/')" aria-label="返回首页">
        <AppIcon name="back" />
      </button>
      <SearchBox :keyword="query.keyword" @search="navigate({ keyword: $event })" />
    </div>
    <SearchFilters :query="query" @change="navigate" />
    <p class="retry" v-if="partial">
      部分来源暂未返回，可稍后重试
      <button class="link" @click="load(true)">重新搜索</button>
    </p>
    <section id="resultArea" aria-label="搜索结果">
      <SearchResultItem
        v-for="row in rows"
        :key="row.id"
        :resource="row"
        :drive="site.driveLabel(row.type)"
        :unlocked="!!session.user && (row.isUnlocked || session.unlocked.has(row.id))"
        @details="router.push('/resource/' + encodeURIComponent(row.id))"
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
      <template v-else>
        {{ rows.length ? '没有更多了' : '没有找到相关资料，试试其他关键词或筛选条件' }}
      </template>
    </div>
  </div>
</template>

<style src="./search.css"></style>
