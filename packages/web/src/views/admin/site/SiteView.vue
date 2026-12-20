<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import SiteInformation from './components/SiteInformation.vue'
import QrManager from './components/QrManager.vue'
import NoticeManager from './components/NoticeManager.vue'
import { siteIssues } from './validation'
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
    icon: 'other',
    dirty: changed((v) => v.qrCodes),
    meta: (value.value?.qrCodes.length ?? 0) + ' 个',
  },
  { name: 'notices', title: '公告管理', icon: 'announce', meta: noticeCount.value, independent: true },
])
</script>
<template>
  <ConfigPanel title="站点内容" :groups :state :invalid>
    <template #information><SiteInformation v-if="value && issues" :data="value" :issues /></template>
    <template #guidance>
      <SiteInformation v-if="value && issues" :data="value" :issues guidance />
    </template>
    <template #qr><QrManager v-if="value" v-model="value.qrCodes" /></template>
    <template #notices><NoticeManager @count="noticeCount = $event" /></template>
  </ConfigPanel>
</template>
