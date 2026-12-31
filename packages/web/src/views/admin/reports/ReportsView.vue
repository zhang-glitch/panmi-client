<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionLink from '@/components/ActionLink.vue'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ReportSummary from './components/ReportSummary.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
import ReportDialog from './components/ReportDialog.vue'
import { useReports } from './composables/useReports'
const tabs = [
  { value: '', label: '全部' },
  { value: 'pending', label: '待处理' },
  { value: 'resolved', label: '已处理' },
  { value: 'ignored', label: '已忽略' },
] satisfies { value: typeof status.value; label: string }[]
const { list, selected, notice, status, reload } = useReports()
const { replacing, rows, cursor, paged, error, loading, next } = list
</script>
<template>
  <SourceSegments class="report-filter" aria-label="处理状态" v-model="status" :options="tabs" />
  <SuccessFeedback v-model="notice" />
  <div class="refresh-region" :aria-busy="replacing">
    <BrandLoading v-if="replacing" class="refresh-progress" fill />
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="admin-entry moderation-row">
      <ReportSummary :report="row" />
      <ActionGroup class="moderation-actions" v-if="row.status === 'pending'">
        <ActionLink @click="selected = row">处理</ActionLink>
      </ActionGroup>
    </article>
  </div>
  <PageStatus
    v-if="!replacing"
    :loading
    :error
    :cursor
    :paged
    :empty="!rows.length"
    :empty-title="status ? '没有符合条件的举报' : '暂无举报'"
    @next="next"
  >
    <button class="quiet" v-if="status" @click="status = ''">查看全部举报</button>
  </PageStatus>
  <ReportDialog v-if="selected" :report="selected" @close="selected = undefined" @reload="reload" />
</template>

<style scoped>
.report-filter {
  margin-bottom: 16px;
}
@media (max-width: 550px) {
  .report-filter :deep(button[aria-pressed]) {
    padding: 0 3px;
  }
}
</style>
