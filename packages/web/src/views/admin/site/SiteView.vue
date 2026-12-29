<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import SiteInformation from './components/SiteInformation.vue'
import QrManager from './components/QrManager.vue'
import NoticeManager from './components/NoticeManager.vue'
import { siteIssues } from './validation'
import { useSessionStore } from '@/stores/session'
import AuthorSettings from './components/AuthorSettings.vue'
const session = useSessionStore()
const state = useSection('site')
const { value, changed } = state
const issues = computed(() => value.value && siteIssues(value.value))
const invalid = computed(() => issues.value && Object.values(issues.value).find(Boolean))
const noticeCount = ref('')
const groups = computed(() => [
  {
    name: 'information',
    title: '站点信息',
    icon: 'site',
    dirty: changed((v) => [v.siteName, v.slogan, v.defaultTheme, v.disclaimer, v.hotKeywords]),
  },
  {
    name: 'guidance',
    title: '引导提示',
    icon: 'feedback',
    dirty: changed((v) => [v.firstVisitTip, v.insufficientPointsText, v.feedbackTarget]),
  },
  {
    name: 'qr',
    title: '二维码入口',
    icon: 'qrCode',
    dirty: changed((v) => v.qrCodes),
    meta: (value.value?.qrCodes.length ?? 0) + ' / 20 个',
  },
  { name: 'notices', title: '公告管理', icon: 'announce', meta: noticeCount.value, independent: true },
  ...(session.user?.role === 'super_admin'
    ? [
        {
          name: 'author',
          title: '作者主页',
          icon: 'user',
          meta: '超级管理员',
          dirty: changed((v) => [v.authorEntryEnabled, v.author]),
        },
      ]
    : []),
])
</script>
<template>
  <ConfigPanel title="站点内容" :groups :state :invalid :inline-issue="invalid !== issues?.qrCodes">
    <template #information><SiteInformation v-if="value && issues" :data="value" :issues /></template>
    <template #guidance>
      <SiteInformation v-if="value && issues" :data="value" :issues guidance />
    </template>
    <template #qr><QrManager v-if="value" v-model="value.qrCodes" /></template>
    <template #notices><NoticeManager @count="noticeCount = $event" /></template>
    <template #author>
      <AuthorSettings v-if="value && session.user?.role === 'super_admin'" :data="value" />
    </template>
  </ConfigPanel>
</template>
<style>
.config-panels .site-list .site-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: var(--edge);
}
.config-panels .site-list .site-toolbar:last-child {
  border: 0;
  padding-bottom: 0;
}
.config-panels .site-toolbar .primary {
  gap: 6px;
  flex: none;
  font-size: 14px;
  min-height: 36px;
  border-radius: 9px;
  padding-inline: 13px;
  font-weight: 500;
}
.config-panels .admin-sheet .site-list button.site-action {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  color: var(--secondary);
  border-radius: 10px;
  transition:
    background-color 0.15s,
    color 0.15s;
}
.config-panels .admin-sheet .site-list button.site-action:focus-visible {
  background: var(--tint);
  color: var(--accent);
}
.config-panels .admin-sheet .site-list button.site-action.remove:focus-visible {
  background: color-mix(in srgb, var(--error) 9%, transparent);
  color: var(--error);
}
@media (max-width: 720px) {
  .config-panels .admin-sheet .site-list button.site-action {
    width: 40px;
    height: 40px;
  }
  .config-panels .site-toolbar .primary {
    min-height: 40px;
    padding-inline: 10px;
  }
}
</style>
