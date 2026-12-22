<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import AppIcon from '@/components/AppIcon.vue'
import PointsCard from './components/PointsCard.vue'
import UnlockedPanel from './panels/UnlockedPanel.vue'
import TransactionsPanel from './panels/TransactionsPanel.vue'
import FavoritesPanel from './panels/FavoritesPanel.vue'
import SubmissionsPanel from './panels/SubmissionsPanel.vue'
import SettingsPanel from './panels/SettingsPanel.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'

const tabs = [
  { key: 'unlocked', name: '已解锁资源', panel: UnlockedPanel },
  { key: 'transactions', name: '积分流水', panel: TransactionsPanel },
  { key: 'favorites', name: '我的收藏（工具）', panel: FavoritesPanel },
  { key: 'submissions', name: '我提交的工具', panel: SubmissionsPanel },
  { key: 'settings', name: '设置', panel: SettingsPanel },
]
const session = useSessionStore()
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
    path: '/points',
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
    <div class="account-heading">
      <h1>个人中心</h1>
      <div v-if="session.user" class="account-identity">
        <img v-if="session.user.avatar" :src="session.user.avatar" alt="" width="42" height="42" />
        <span v-else class="account-placeholder" aria-hidden="true"><AppIcon name="user" /></span>
        <div>
          <strong>{{ session.user.nickname }}</strong>
          <small v-if="!session.user.avatar">在小程序「我的」中设置头像和昵称</small>
        </div>
      </div>
    </div>
    <template v-if="session.user" :key="session.user.id">
      <PointsCard
        @changed="active.key === 'transactions' && revision++"
        @submit-tool="submitting = true"
      />
      <button v-if="fromResource" class="quiet resume" @click="router.back()">返回查看详情</button>
      <div class="account-tabs" role="group" aria-label="个人中心栏目">
        <button
          class="chip"
          v-for="tab in tabs"
          :key="tab.key"
          :aria-pressed="active === tab"
          @click="select(tab.key)"
        >
          {{ tab.name }}
        </button>
      </div>
      <div class="account-content" :data-section="active.key">
        <UnlockedPanel v-if="active.key === 'unlocked'" @keyword="unlockedKeyword = $event" />
        <component v-else :is="active.panel" :key="revision" />
      </div>
      <SubmissionDialog v-if="submitting" @close="submitting = false" @saved="submitted" />
    </template>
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
