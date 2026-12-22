<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{ mobile?: boolean }>()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const site = useSiteStore()
// 榜单导航沿用上次筛选。个人中心的直接入口始终打开已解锁资源。
let lastGithub = '/github'
watch(
  () => route.fullPath,
  (path) => {
    if (route.name === 'github') lastGithub = path
  },
  { immediate: true },
)
const links = computed(() => [
  { url: '/', icon: 'search', label: '搜索' },
  { url: '/tools', icon: 'tools', label: '工具库' },
  ...(site.config?.tools.githubBoards?.some(
    (b) => b.source !== 'trending' || site.config?.tools.githubRankingVersion === 2,
  )
    ? [{ url: '/github', icon: 'github', label: 'GitHub 榜' }]
    : []),
  { url: '/points', icon: 'user', label: '个人中心' },
  ...(session.isAdmin ? [{ url: session.lastAdmin, icon: 'admin', label: '管理' }] : []),
])
const active = computed(() =>
  route.matched.some((r) => r.name === 'admin')
    ? session.lastAdmin
    : route.name === 'resource' || route.name === 'search'
      ? '/'
      : route.path,
)
</script>
<template>
  <nav :id="mobile ? 'bottom' : undefined" :aria-label="mobile ? '移动端导航' : '主导航'">
    <button
      v-for="link in links"
      :key="link.url"
      :aria-current="link.url === active ? 'page' : undefined"
      @click="router.push(link.url === '/github' ? lastGithub : link.url)"
    >
      <AppIcon :name="link.icon" :size="mobile ? 20 : 18" />
      {{ link.label }}
    </button>
  </nav>
</template>
