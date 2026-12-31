<script setup lang="ts">
import { usePhone } from '@/components/usePhone'
import PhoneSheet from '@/components/PhoneSheet.vue'
import { useConfirm } from '@/components/useConfirm'
import { watch, provide, ref, onScopeDispose } from 'vue'
import { useRoute, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { draftKey, createDrafts } from '@/modules/admin/config/useDrafts'
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import AuditDialog from './AuditDialog.vue'
import { useSessionStore } from '@/stores/session'
import type { Section } from '@/api/admin/config'
const phone = usePhone()
const menu = ref(false)
defineExpose({
  canLeave,
  showMenu: () => {
    menu.value = true
  },
})
const tabs = [
  ['sources', '来源', 'layers'],
  ['search', '搜索行为', 'search'],
  ['stats', '数据统计', 'github'],
  ['tools', '工具库', 'tools'],
  ['rules', '积分规则', 'points'],
  ['codes', '兑换码管理', 'codes'],
  ['users', '用户管理', 'user'],
  ['site', '站点内容', 'site'],
  ['limits', '接口限流', 'shield'],
]
const session = useSessionStore()
const route = useRoute()
// 仅在本次会话内记住已匹配的管理路径，不缓存查询串或私有记录。
watch(
  () => route.path,
  (path) => {
    session.lastAdmin = path
  },
  { immediate: true },
)
const audit = ref(false)
const workspace = createDrafts()
provide(draftKey, workspace)
const { changed, busy } = workspace
function pending(path: string) {
  return workspace.dirty(path as Section) || (path === 'tools' && workspace.dirty('rankings'))
}
// 栏目间保留草稿，离开专区或刷新前提示。提交期间锁定当前操作。
function unload(event: BeforeUnloadEvent) {
  if (changed.value || busy.value) event.preventDefault()
}
window.addEventListener('beforeunload', unload)
onScopeDispose(() => window.removeEventListener('beforeunload', unload))
onBeforeRouteUpdate(() => !busy.value)
const ask = useConfirm()
async function canLeave() {
  return (
    !busy.value &&
    (!changed.value || (await ask('离开管理专区会丢失未保存的草稿。', '放弃并离开', '返回编辑')))
  )
}
onBeforeRouteLeave(canLeave)
const tab = (name: string) => tabs.find(([path]) => path === name)!
const sections = [
  {
    label: '搜索与数据',
    items: [tab('sources'), tab('search'), tab('stats'), ['reports', '举报处理', 'shield']],
  },
  {
    label: '工具与内容',
    items: [
      tab('tools'),
      ['review', '工具管理', 'list'],
      ['rankings', 'GitHub 榜单', 'github'],
      tab('site'),
    ],
  },
  { label: '账号与系统', items: [tab('users'), tab('rules'), tab('codes'), tab('limits')] },
]
watch([phone, () => route.path], () => (menu.value = false))
</script>
<template>
  <aside class="admin-directory">
    <div class="admin-row admin-heading">
      <button v-if="phone" class="open-directory" aria-haspopup="dialog" @click="menu = true">
        <AppIcon name="layers" :size="18" />
        管理栏目
        <AppIcon name="down" :size="15" />
        <i v-if="changed" class="dirty-dot" role="img" aria-label="有未保存修改" />
      </button>
      <h1 v-else>管理专区</h1>
      <button @click="audit = true">
        <AppIcon name="historyRank" :size="16" />
        改动记录
      </button>
    </div>
    <PhoneSheet v-if="phone && menu" title="管理专区" @close="menu = false">
      <nav class="admin-sections" id="admin-links" aria-label="管理栏目">
        <section v-for="section in sections" :key="section.label">
          <h3>{{ section.label }}</h3>
          <RouterLink
            v-for="[path, label, icon] in section.items"
            :key="path"
            :to="'/admin/' + path"
            @click="menu = false"
          >
            <AppIcon :name="icon" :size="18" />
            {{ label }}
            <i v-if="pending(path)" class="dirty-dot" role="img" aria-label="有未保存修改" />
          </RouterLink>
        </section>
      </nav>
    </PhoneSheet>
    <div v-if="!phone" class="admin-nav">
      <nav class="admin-tabs" id="admin-links" aria-label="管理栏目">
        <template v-for="[path, label, icon] in tabs" :key="path">
          <RouterLink
            :to="'/admin/' + path"
            :class="{
              selected:
                (path === 'tools' && ['/admin/rankings', '/admin/review'].includes(route.path)) ||
                (path === 'stats' && route.path === '/admin/reports'),
            }"
          >
            <AppIcon :name="icon" :size="17" />
            {{ label }}
            <i v-if="pending(path)" class="dirty-dot" role="img" aria-label="有未保存修改" />
          </RouterLink>
        </template>
      </nav>
    </div>
  </aside>
  <div class="admin-content">
    <header
      v-if="route.path === '/admin/review' || route.path === '/admin/reports'"
      class="admin-row moderation-heading"
    >
      <div class="guided-heading">
        <h2>{{ route.path === '/admin/review' ? '工具管理' : '举报处理' }}</h2>
        <ConfigHelp :topic="route.path === '/admin/review' ? 'review' : 'reports'" />
      </div>
      <RouterLink
        class="admin-back"
        :to="route.path === '/admin/review' ? '/admin/tools' : '/admin/stats'"
      >
        <AppIcon name="back" :size="16" />
        {{ route.path === '/admin/review' ? '返回工具库配置' : '返回数据统计' }}
      </RouterLink>
    </header>
    <section
      class="admin-page"
      :class="{
        'admin-sheet': ['/admin/users', '/admin/review', '/admin/reports', '/admin/codes'].includes(
          route.path,
        ),
      }"
    >
      <RouterView />
    </section>
  </div>
  <AuditDialog v-if="audit" @close="audit = false" />
</template>
