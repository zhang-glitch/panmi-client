<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUnlocked } from '@/api/account'
import { useSiteStore } from '@/stores/site'
import { formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import { useRecords } from './useRecords'
import RecordFooter from './RecordFooter.vue'

const site = useSiteStore()
const router = useRouter()
const route = useRoute()
const keyword = ref(typeof route.query.keyword === 'string' ? route.query.keyword : '')
// 防抖期间若用户触发续页，旧游标仍须配合原查询词。
let appliedKeyword = keyword.value
const { rows, loading, error, cursor, next, reset } = useRecords((cursor, signal) =>
  getUnlocked(cursor, signal, appliedKeyword),
)
// 替换当前历史项，复看返回仍保留筛选，同时避免为每次按键增加一条浏览历史。
watch(keyword, (value, _, cleanup) => {
  const timer = setTimeout(() => {
    router.replace({ path: '/points', query: { tab: 'unlocked', keyword: value || undefined } })
    appliedKeyword = value
    reset()
  }, 250)
  cleanup(() => clearTimeout(timer))
})
</script>
<template>
  <label class="unlocked-search">
    <AppIcon name="search" />
    <input
      type="search"
      maxlength="50"
      v-model.trim="keyword"
      placeholder="搜索已解锁资源"
      aria-label="搜索已解锁资源"
    />
  </label>
  <article v-for="item in rows" :key="item.id" class="account-row">
    <div>
      <strong>{{ item.title }}</strong>
      <small>
        <template v-if="item.available">{{ site.driveLabel(item.type) }} · {{ item.source }} ·</template>
        {{ formatDate(item.unlockedAt) }} 解锁
      </small>
    </div>
    <button
      class="quiet"
      v-if="item.available"
      @click="router.push('/resource/' + encodeURIComponent(item.id))"
    >
      查看详情
    </button>
    <span v-else>已不可用</span>
  </article>
  <RecordFooter :loading :error :cursor :empty="!rows.length" @next="next">
    暂无匹配的已解锁资源
    <button class="link" v-if="keyword" @click="keyword = ''">清空筛选</button>
    <RouterLink class="link" v-else to="/">去搜索</RouterLink>
  </RecordFooter>
</template>
