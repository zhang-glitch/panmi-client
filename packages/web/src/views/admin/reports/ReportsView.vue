<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ReportSummary from './components/ReportSummary.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
import ReportDialog from './components/ReportDialog.vue'
import { useReports } from './composables/useReports'
const tabs = { '': '全部', pending: '待处理', resolved: '已处理', ignored: '已忽略' }
const { list, selected, notice, status, reload } = useReports()
const { replacing, rows, cursor, error, loading, next } = list
</script>
<template>
  <div class="admin-row">
    <h2>举报处理</h2>
    <div class="admin-filters">
      <button
        v-for="(label, key) in tabs"
        :key="key"
        class="chip"
        :aria-pressed="status === key"
        @click="status = key"
      >
        {{ label }}
      </button>
    </div>
  </div>
  <SuccessFeedback v-model="notice" />
  <div class="refresh-region" :aria-busy="replacing">
    <BrandLoading v-if="replacing" class="refresh-progress" />
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="admin-row admin-entry">
      <ReportSummary :report="row" />
      <div class="record-actions">
        <span
          class="record-status"
          :class="{ pending: row.status === 'pending', done: row.status === 'resolved' }"
        >
          {{ tabs[row.status] }}
        </span>
        <button v-if="row.status === 'pending'" class="quiet" @click="selected = row">处理</button>
      </div>
    </article>
  </div>
  <PageStatus v-if="!replacing" :loading :error :cursor :empty="!rows.length" @next="next" />
  <ReportDialog v-if="selected" :report="selected" @close="selected = undefined" @reload="reload" />
</template>
