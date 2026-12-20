<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUnreadCount } from '../composables/useUnreadCount'
import AppIcon from '@/components/AppIcon.vue'
import InboxPanel from '@/modules/messages/InboxPanel.vue'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'
import { useSiteStore } from '@/stores/site'
import BrandMark from '@/components/BrandMark.vue'
import PortalNav from './PortalNav.vue'

const props = defineProps<{ beforeSwitch?: () => Promise<boolean> }>()
async function switchIdentity() {
  if (!props.beforeSwitch || (await props.beforeSwitch())) session.login = true
}
const site = useSiteStore()
const session = useSessionStore()
const theme = useThemeStore()
const route = useRoute()
const router = useRouter()
const vFocus = { mounted: (el: HTMLElement) => el.focus() }
const modes = { light: '亮色', dark: '暗色', system: '跟随系统' }
const panel = ref('')
const { unread, refresh } = useUnreadCount()
let opener: HTMLButtonElement
function open(key: string, event: MouseEvent) {
  opener = event.currentTarget as HTMLButtonElement
  panel.value = panel.value === key ? '' : key
}

// 只在主动关闭时还焦，路由和身份变化时由新页面决定焦点。
function dismiss() {
  panel.value = ''
  opener.focus({ preventScroll: true })
}

watch([() => route.fullPath, () => session.user?.id], () => (panel.value = ''))
</script>
<template>
  <header id="top">
    <div class="topbar">
      <button class="logo" @click="router.push('/')" aria-label="盘觅首页">
        <BrandMark />
        <b class="site-name" :title="site.config?.site.siteName">
          {{ site.config?.site.siteName || '盘觅' }}
        </b>
        <span>PanMi</span>
      </button>
      <PortalNav />
      <div class="right">
        <button
          class="plain"
          id="msgBtn"
          aria-label="消息"
          :aria-expanded="panel === '消息'"
          @click="open('消息', $event)"
        >
          <AppIcon name="bell" />
          <i v-if="unread" />
        </button>
        <button
          class="plain theme-toggle"
          :aria-label="'主题切换，当前' + modes[theme.mode]"
          :aria-expanded="panel === '主题'"
          @click="open('主题', $event)"
        >
          <AppIcon :name="theme.mode" />
        </button>
        <button v-if="!session.user" class="login" @click="session.login = true">登录</button>
        <button v-else-if="session.localLogin" class="login" @click="switchIdentity">切换身份</button>
      </div>
    </div>
  </header>
  <template v-if="panel">
    <div class="outside" @click="dismiss"></div>
    <div
      id="panel"
      :class="panel === '主题' ? 'theme-panel' : 'message-panel'"
      @keydown.esc="dismiss"
      tabindex="-1"
      v-focus
    >
      <template v-if="panel === '主题'">
        <button
          v-for="(name, key) in modes"
          :key="key"
          :aria-pressed="key === theme.mode"
          @click="
            () => {
              theme.select(key)
              dismiss()
            }
          "
        >
          <AppIcon :name="key" />
          {{ name }}
          <AppIcon v-if="key === theme.mode" name="check" />
        </button>
      </template>
      <InboxPanel v-else :unread="unread" @navigate="panel = ''" @refresh="refresh" />
    </div>
  </template>
</template>
