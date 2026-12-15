<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUnreadCount } from '@/api/messages'
import AppIcon from '@/components/AppIcon.vue'
import InboxPanel from '@/components/messages/InboxPanel.vue'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'
import { useSiteStore } from '@/stores/site'
import BrandMark from './BrandMark.vue'
import PortalNav from './PortalNav.vue'

const site = useSiteStore()
const session = useSessionStore()
const theme = useThemeStore()
const route = useRoute()
const router = useRouter()
const vFocus = { mounted: (el: HTMLElement) => el.focus() }
const modes = { light: '亮色', dark: '暗色', system: '跟随系统' }
const panel = ref('')
const unread = ref(0)
function open(key: string) {
  panel.value = panel.value === key ? '' : key
}

// 从后台回到页面时同步其他设备产生的消息。晚到的旧计数不能覆盖已读结果。
let revision = 0
function onVisibilityChange() {
  if (!document.hidden) refresh()
}
onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange))

async function refresh() {
  const current = ++revision
  const id = session.user?.id
  if (!id) return
  try {
    const data = await getUnreadCount()
    if (id === session.user?.id && current === revision) unread.value = data.count
  } catch {
    // 未读数仅用于提示，请求失败时保留最后一次有效结果。
  }
}

watch(() => session.inboxRevision, refresh)
watch(
  () => session.user?.id,
  () => {
    panel.value = ''
    unread.value = 0
    refresh()
  },
)
watch(
  () => route.fullPath,
  () => (panel.value = ''),
)
</script>
<template>
  <header id="top">
    <div class="topbar">
      <button class="logo" @click="router.push('/')" aria-label="盘觅首页">
        <BrandMark />
        {{ site.config?.site.siteName || '盘觅' }}
        <span>PanMi</span>
      </button>
      <PortalNav />
      <div class="right">
        <button class="plain" id="msgBtn" aria-label="消息" @click="open('消息')">
          <AppIcon name="bell" />
          <i v-if="unread" />
        </button>
        <button class="plain" :aria-label="'主题切换，当前' + modes[theme.mode]" @click="open('主题')">
          <AppIcon :name="theme.mode" />
        </button>
        <button v-if="!session.user" class="login" @click="session.login = true">登录</button>
      </div>
    </div>
  </header>
  <template v-if="panel">
    <div class="outside" @click="panel = ''"></div>
    <div id="panel" @keydown.esc="panel = ''" tabindex="-1" v-focus>
      <template v-if="panel === '主题'">
        <button
          class="suggest-item"
          v-for="(name, key) in modes"
          :key="key"
          :aria-pressed="key === theme.mode"
          @click="
            () => {
              theme.select(key)
              panel = ''
            }
          "
        >
          <AppIcon :name="key" />
          {{ name }}
          <AppIcon v-if="key === theme.mode" name="check" />
        </button>
      </template>
      <InboxPanel v-else @refresh="refresh" />
    </div>
  </template>
</template>
