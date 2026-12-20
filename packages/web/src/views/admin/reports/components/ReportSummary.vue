<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import type { Report } from '@/api/admin/reports'
import { formatDateTime } from '@/utils/format'
defineProps<{ report: Report }>()
const reasons = { invalid: '链接失效', password: '提取码错误', mismatch: '内容不符', other: '其他' }
</script>
<template>
  <div class="record-info">
    <div class="record-title">
      <h3>{{ report.title }}</h3>
      <span
        class="record-status"
        :class="{ pending: report.status === 'pending', done: report.status === 'resolved' }"
      >
        {{ { pending: '待处理', resolved: '已处理', ignored: '已忽略' }[report.status] }}
      </span>
    </div>
    <p v-if="report.description" class="record-description">{{ report.description }}</p>
    <div class="record-meta">
      <span>{{ reasons[report.reason] }}</span>
      <span>
        <AppIcon name="user" :size="14" />
        {{ report.reporterName }}
      </span>
      <time :datetime="report.createdAt">{{ formatDateTime(report.createdAt) }}</time>
    </div>
    <p v-if="report.result" class="record-note">处理结果 · {{ report.result }}</p>
  </div>
</template>
