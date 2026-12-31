<script setup lang="ts">
import { usePhone } from '@/components/usePhone'
import { ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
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
const phone = usePhone()
const site = useSiteStore()
const session = useSessionStore()
const theme = useThemeStore()
const route = useRoute()
const vFocus = { mounted: (el: HTMLElement) => el.focus({ preventScroll: true }) }
const modes = { light: '亮色', dark: '暗色', system: '跟随系统' }
const popup = ref<HTMLElement>()
const panel = ref('')
const { unread, refresh } = useUnreadCount()
let opener: HTMLButtonElement
function open(key: string, event: MouseEvent) {
  opener = event.currentTarget as HTMLButtonElement
  panel.value = panel.value === key ? '' : key
}

// 点击其他操作时直接交给目标处理，切换两个面板只需一次点击。
watch(panel, (key, _, cleanup) => {
  if (!key) return
  function outside(event: Event) {
    const target = event.target
    if (target instanceof Node && !popup.value?.contains(target) && !opener.contains(target))
      panel.value = ''
  }
  // 移动端回到页头后，旧滚动事件可能在打开面板后才派发。只响应打开后的页面位移。
  const openedAt = window.scrollY
  function scroll(event: Event) {
    if (event.target !== document && event.target !== event.currentTarget) return
    if (window.scrollY !== openedAt) panel.value = ''
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape' && !event.defaultPrevented) dismiss()
  }
  document.addEventListener('keydown', escape)
  window.addEventListener('scroll', scroll, { passive: true })
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  cleanup(() => {
    document.removeEventListener('keydown', escape)
    window.removeEventListener('scroll', scroll)
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('focusin', outside)
  })
})
// 退出时立即释放点击区域，新面板可以直接打开。
function leavePanel(panel: Element, done: () => void) {
  panel.setAttribute('inert', '')
  if (!panel.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return done()
  panel
    .animate([{ opacity: 0, transform: 'translateY(-4px)' }], {
      duration: 130,
      easing: 'ease-in',
      fill: 'forwards',
    })
    .finished.then(done, done)
}
function cycle(event: KeyboardEvent) {
  const items = Array.from(
    popup.value!.querySelectorAll<HTMLElement>(
      'button:enabled,summary,a[href],input:enabled,[tabindex="0"]',
    ),
  ).filter((el) => el.getClientRects().length)
  const index = items.indexOf(document.activeElement as HTMLElement)
  if (!items.length || (event.shiftKey ? index <= 0 : index === items.length - 1)) {
    event.preventDefault()
    const target = event.shiftKey ? items.at(-1) : items[0]
    target?.focus()
  }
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
      <RouterLink class="logo" to="/" aria-label="盘觅首页">
        <BrandMark />
        <b class="site-name" :title="site.config?.site.siteName">
          {{ site.config?.site.siteName || '盘觅' }}
        </b>
        <span>PanMi</span>
      </RouterLink>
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
  <Transition :css="false" @leave="leavePanel">
    <div
      v-if="panel"
      id="panel"
      ref="popup"
      @keydown.tab="cycle"
      :class="panel === '主题' ? 'theme-panel' : 'message-panel'"
      @keydown.esc.stop="dismiss"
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
      <template v-else>
        <button v-if="phone" class="close-inbox" aria-label="关闭消息" @click="dismiss">
          <AppIcon name="close" :size="18" />
        </button>
        <InboxPanel :unread="unread" @navigate="panel = ''" @refresh="refresh" />
      </template>
    </div>
  </Transition>
</template>
