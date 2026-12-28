<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { getCurrentUser } from '@/api/auth'
import { withCancellation } from '@/api/cancellation'
import BrandLoading from '@/components/BrandLoading.vue'
import AppIcon from '@/components/AppIcon.vue'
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
  { key: 'settings', name: '设置', short: '设置', icon: 'user', panel: SettingsPanel },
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
// 页签只替换本条历史记录。返回目标由浏览器保存，不接受外部传入的跳转地址。
const fromResource = history.state?.back?.startsWith('/resource/')
function select(tab: string) {
  if (active.value.key === tab) return
  router.replace({
    path: '/account',
    query: { tab, keyword: tab === 'unlocked' ? unlockedKeyword.value || undefined : undefined },
  })
}
function submitted() {
  submitting.value = false
  if (active.value.key === 'submissions') revision.value++
  select('submissions')
}
</script>
<template>
  <div class="wrap account">
    <h1 :class="{ 'visually-hidden': session.user }">个人中心</h1>
    <template v-if="session.user" :key="session.user.id">
      <PointsCard
        @changed="active.key === 'transactions' && revision++"
        @submit-tool="submitting = true"
      >
        <div class="account-identity">
          <img v-if="session.user.avatar" :src="session.user.avatar" alt="" width="52" height="52" />
          <span v-else class="account-placeholder" aria-hidden="true">
            <AppIcon name="user" :size="26" />
          </span>
          <div>
            <strong :title="session.user.nickname">{{ session.user.nickname || '盘觅用户' }}</strong>
            <small>个人中心</small>
          </div>
        </div>
      </PointsCard>
      <button v-if="fromResource" class="quiet resume" @click="router.back()">返回查看详情</button>
      <div class="account-tabs" role="group" aria-label="个人中心栏目">
        <button
          class="chip"
          v-for="tab in tabs"
          :key="tab.key"
          :aria-label="tab.name"
          :aria-pressed="active === tab"
          @click="select(tab.key)"
        >
          <AppIcon :name="tab.icon" :size="18" />
          <span class="tab-long">{{ tab.key === 'favorites' ? '收藏的工具' : tab.name }}</span>
          <span class="tab-short">{{ tab.short }}</span>
        </button>
      </div>
      <div class="account-content" :data-section="active.key">
        <UnlockedPanel v-if="active.key === 'unlocked'" @keyword="unlockedKeyword = $event" />
        <component
          v-else
          :is="active.panel"
          v-bind="active.key === 'transactions' || active.key === 'submissions' ? { revision } : {}"
        />
      </div>
      <SubmissionDialog v-if="submitting" @close="submitting = false" @saved="submitted" />
    </template>
    <section v-else-if="session.identifying" class="guest-account"><BrandLoading /></section>
    <section v-else class="guest-account">
      <AppIcon name="user" :size="32" />
      <h2>登录后查看你的记录</h2>
      <p>查看已解锁的资源、收藏的工具和积分明细。</p>
      <button class="primary login-account" @click="session.login = true">登录查看个人中心</button>
    </section>
  </div>
</template>
<style>
@import './account.css';
</style>
