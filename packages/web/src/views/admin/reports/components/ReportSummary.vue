<script setup lang="ts">
import type { Report } from '@/api/admin/reports'
import { formatDateTime } from '@/utils/format'
defineProps<{ report: Report }>()
const reasons = { invalid: '链接失效', password: '提取码错误', mismatch: '内容不符', other: '其他' }
</script>
<template>
  <div class="record-info">
    <strong>{{ report.title }}</strong>
    <p>
      {{ reasons[report.reason] }} · {{ report.reporterName }} · {{ formatDateTime(report.createdAt) }}
    </p>
    <p v-if="report.description">{{ report.description }}</p>
    <p v-if="report.result">处理结果 · {{ report.result }}</p>
  </div>
</template>
