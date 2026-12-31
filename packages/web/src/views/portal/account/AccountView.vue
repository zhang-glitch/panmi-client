<script setup lang="ts">
import { usePhone } from '@/components/usePhone'
import { useSiteStore } from '@/stores/site'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import type { Submission } from '@/api/tools'
import { getCurrentUser } from '@/api/auth'
import { withCancellation } from '@/api/cancellation'
import BrandLoading from '@/components/BrandLoading.vue'
import AppIcon from '@/components/AppIcon.vue'
import AccountIdentity from './components/AccountIdentity.vue'
import PointsCard from './components/PointsCard.vue'
import UnlockedPanel from './panels/UnlockedPanel.vue'
import TransactionsPanel from './panels/TransactionsPanel.vue'
import FavoritesPanel from './panels/FavoritesPanel.vue'
import SubmissionsPanel from './panels/SubmissionsPanel.vue'
import SettingsPanel from './panels/SettingsPanel.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'

const tabs = [
  { key: 'unlocked', name: '已解锁资源', short: '已解锁', icon: 'file', panel: UnlockedPanel },
  { key: 'favorites', name: '我的收藏（工具）', short: '收藏', icon: 'heart', panel: FavoritesPanel },
  { key: 'transactions', name: '积分流水', short: '积分', icon: 'points', panel: TransactionsPanel },
  { key: 'submissions', name: '我提交的工具', short: '投稿', icon: 'tools', panel: SubmissionsPanel },
  { key: 'settings', name: '设置', short: '设置', icon: 'admin', panel: SettingsPanel },
]
const session = useSessionStore()
// 跨账号复核不会携带头像。只补齐当前账号的头像，不用迟到的资料覆盖会话。
watch(
  () => session.user,
  async (current, _, cleanup) => {
    if (current?.avatar !== null) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    try {
      const profile = await withCancellation([controller.signal], 10000, getCurrentUser)
      if (!controller.signal.aborted && profile.id === current.id) current.avatar = profile.avatar
    } catch {
      // 头像加载失败沿用占位图，不影响个人中心的其他操作。
    }
  },
  { immediate: true },
)
const route = useRoute()
const router = useRouter()
const active = computed(() => tabs.find((tab) => tab.key === route.query.tab) ?? tabs[0])
const phone = usePhone()
const site = useSiteStore()
const overview = computed(
  () => phone.value && !route.query.keyword && !tabs.some((tab) => tab.key === route.query.tab),
)
function backToAccount() {
  if (history.state?.back === '/account') router.back()
  else router.replace('/account')
}
const content = useTemplateRef<HTMLElement>('content')
// 在旧列表卸载前记录已经滚出视口的高度，避免浏览器在新栏目首屏返回前回收滚动距离。
watch(active, () => {
  if (phone.value) return
  const panel = content.value
  if (!panel) return
  panel.style.setProperty('--panel-scrolled', Math.max(0, -panel.getBoundingClientRect().top) + 'px')
})
const unlockedKeyword = ref('')
const revision = ref(0)
const submitting = ref(false)
watch(
  () => session.user?.id,
  () => {
    unlockedKeyword.value = ''
    submitting.value = false
  },
)
// 从手机概览进入子页时保留返回入口，其余栏目切换复用当前历史记录。
function select(tab: string) {
  if (!overview.value && active.value.key === tab) return
  const next = {
    path: '/account',
    query: { tab, keyword: tab === 'unlocked' ? unlockedKeyword.value || undefined : undefined },
  }
  if (overview.value) router.push(next)
  else router.replace(next)
}
function stepTab(event: KeyboardEvent, offset: number) {
  const current = event.currentTarget as HTMLButtonElement
  const buttons = Array.from(current.parentElement!.querySelectorAll('button'))
  const next = buttons[(buttons.indexOf(current) + offset + buttons.length) % buttons.length]
  next.focus()
  if (!overview.value) next.click()
}
function submitted(result: Submission) {
  submitting.value = false
  // 个人中心直接发布后，返回已缓存的工具库也应看到新条目。
  if (result.visible) session.catalogRevision++
  if (active.value.key === 'submissions') revision.value++
  select('submissions')
}
</script>
<template>
  <div class="wrap account">
    <h1 :class="{ 'visually-hidden': session.user }">个人中心</h1>
    <template v-if="session.user" :key="session.user.id">
      <div class="account-dashboard" :class="{ overview, 'account-detail': phone && !overview }">
        <header v-if="phone && !overview" class="account-heading">
          <button aria-label="返回个人中心" @click="backToAccount">
            <AppIcon name="back" :size="21" />
          </button>
          <h2>{{ active.key === 'favorites' ? '收藏的工具' : active.name }}</h2>
          <button
            v-if="active.key === 'submissions' && site.config?.tools.categories.length"
            class="link"
            @click="submitting = true"
          >
            <AppIcon name="plus" :size="16" />
            {{ session.isAdmin ? '发布' : '投稿' }}
          </button>
          <RouterLink v-if="active.key === 'favorites'" class="link" to="/tools">工具库</RouterLink>
        </header>
        <div class="account-side">
          <AccountIdentity v-if="!overview" />

          <div class="account-tabs" role="group" aria-label="个人中心栏目">
            <button
              class="account-tab"
              v-for="tab in tabs"
              :key="tab.key"
              :aria-label="tab.name"
              :aria-pressed="overview ? undefined : active === tab"
              @click="select(tab.key)"
              @keydown.right.prevent="stepTab($event, 1)"
              @keydown.left.prevent="stepTab($event, -1)"
              @keydown.down.prevent="stepTab($event, 1)"
              @keydown.up.prevent="stepTab($event, -1)"
            >
              <AppIcon :name="tab.icon" :size="18" />
              <span class="tab-long">{{ tab.key === 'favorites' ? '收藏的工具' : tab.name }}</span>
              <span class="tab-short">{{ tab.short }}</span>
              <AppIcon class="tab-chevron" name="down" :size="15" />
            </button>
          </div>
        </div>
        <div class="account-work">
          <div class="account-wallet" v-show="!phone || overview || active.key === 'transactions'">
            <PointsCard
              :overview
              @changed="active.key === 'transactions' && revision++"
              @submit-tool="submitting = true"
            />
          </div>
          <section
            v-if="!overview"
            ref="content"
            class="account-content"
            :data-section="active.key"
            :aria-label="active.name"
          >
            <UnlockedPanel v-if="active.key === 'unlocked'" @keyword="unlockedKeyword = $event" />
            <component
              v-else
              :is="active.panel"
              v-bind="active.key === 'transactions' || active.key === 'submissions' ? { revision } : {}"
            />
          </section>
        </div>
      </div>
      <SubmissionDialog v-if="submitting" @close="submitting = false" @saved="submitted" />
    </template>
    <section v-else-if="session.identifying" class="guest-account"><BrandLoading fill /></section>
    <section v-else class="guest-account">
      <AppIcon name="user" :size="32" />
      <h2>登录后查看你的记录</h2>
      <button class="primary login-account" @click="session.login = true">登录查看个人中心</button>
    </section>
  </div>
</template>
<style>
@import './account.css';
</style>
