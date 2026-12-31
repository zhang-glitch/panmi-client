<script setup lang="ts">
import StatusDot from '@/components/StatusDot.vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Report } from '@/api/admin/reports'
import { formatDateTime } from '@/utils/format'
defineProps<{ report: Report }>()
const reasons = { invalid: '链接失效', password: '提取码错误', mismatch: '内容不符', other: '其他' }
</script>
<template>
  <div class="record-info">
    <div class="record-title">
      <h3 :title="report.title">{{ report.title }}</h3>
      <StatusDot
        class="record-status"
        :type="
          report.status === 'pending' ? 'warning' : report.status === 'resolved' ? 'success' : 'default'
        "
      >
        {{ { pending: '待处理', resolved: '已处理', ignored: '已忽略' }[report.status] }}
      </StatusDot>
    </div>
    <p class="record-description" :title="report.description">{{ report.description }}</p>
    <div class="record-meta">
      <span>{{ reasons[report.reason] }}</span>
      <span>
        <AppIcon name="user" :size="14" />
        <span class="record-author" :title="report.reporterName">{{ report.reporterName }}</span>
      </span>
      <time :datetime="report.createdAt">{{ formatDateTime(report.createdAt) }}</time>
    </div>
    <p v-if="report.result" class="record-note" :title="`处理结果 · ${report.result}`">
      处理结果 · {{ report.result }}
    </p>
  </div>
</template>
