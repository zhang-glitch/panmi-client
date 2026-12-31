<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ mobile?: boolean; adminMenu?: boolean }>()
const emit = defineEmits<{ menu: [] }>()
function openMenu(event: MouseEvent, url: string) {
  if (props.adminMenu && url === session.lastAdmin && session.isAdmin) {
    event.preventDefault()
    emit('menu')
  }
}
const route = useRoute()
const session = useSessionStore()
const site = useSiteStore()
// 榜单导航沿用上次筛选。个人中心在手机上先显示概览，桌面默认打开已解锁资源。
const lastGithub = ref('/github')
watch(
  () => route.fullPath,
  (path) => {
    if (route.name === 'github') lastGithub.value = path
  },
  { immediate: true },
)
const links = computed(() => [
  { url: '/', icon: 'search', label: '搜索' },
  { url: '/tools', icon: 'tools', label: '工具库' },
  ...(site.hasBoards ? [{ url: '/github', icon: 'github', label: 'GitHub 榜' }] : []),
  { url: '/account', icon: 'user', label: '个人中心' },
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
    <RouterLink
      v-for="link in links"
      :key="link.url"
      @click.capture="openMenu($event, link.url)"
      :aria-current="link.url === active ? 'page' : undefined"
      :to="link.url === '/github' ? lastGithub : link.url"
    >
      <AppIcon :name="link.icon" :size="mobile ? 20 : 18" />
      {{ link.label }}
    </RouterLink>
  </nav>
</template>
