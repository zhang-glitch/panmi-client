<script setup lang="ts">
import { watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { getTransactions } from '@/api/points'
import { useSessionStore } from '@/stores/session'
import { useRecords } from '@/modules/records/useRecords'
import RecordFooter from '../components/RecordFooter.vue'
import VirtualList from '@/modules/records/VirtualList.vue'
const { rows, loading, error, cursor, paged, next, refilter } = useRecords(
  getTransactions,
  useSessionStore().accountCache.transactions,
)
const icons = { signin: 'calendar', tool: 'tools', unlock: 'file', redeem: 'codes', adjust: 'admin' }
const labels = {
  signin: '每日签到',
  tool: '工具采纳',
  unlock: '解锁资源',
  redeem: '兑换码到账',
  adjust: '积分调整',
}
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'medium',
  timeStyle: 'short',
  hour12: false,
})
const props = defineProps<{ revision?: number }>()
watch(() => props.revision, refilter)
</script>
<template>
  <div :class="rows.length ? 'record-list transactions' : 'record-placeholder'">
    <div v-if="rows.length" class="record-heading" aria-hidden="true">
      <span>变动原因</span>
      <span>时间</span>
      <span>变动</span>
      <span>余额</span>
    </div>
    <VirtualList v-if="rows.length" v-slot="{ batch }" :items="rows">
      <article class="account-row transaction" v-for="entry in batch" :key="entry.id">
        <div class="record-item">
          <span class="record-icon" aria-hidden="true">
            <AppIcon :name="icons[entry.kind]" :size="20" />
          </span>
          <div>
            <strong>{{ labels[entry.kind] }}</strong>
            <!-- 签到备注是记账日期，流水只展示下方的北京时间。 -->
            <small v-if="entry.note && entry.kind !== 'signin'" class="record-text" :title="entry.note">
              {{ entry.note }}
            </small>
          </div>
        </div>
        <time :datetime="entry.createdAt">{{ clock.format(new Date(entry.createdAt)) }}</time>
        <span class="amount">
          <b :class="{ credit: entry.delta > 0 }">{{ entry.delta > 0 ? '+' : '' }}{{ entry.delta }}</b>
        </span>
        <span class="balance">
          <span class="compact-label">余额</span>
          {{ entry.balance }}
        </span>
      </article>
    </VirtualList>
    <RecordFooter
      icon="points"
      title="暂无积分流水"
      :loading
      :error
      :cursor
      :paged
      :empty="!rows.length"
      @next="next"
    />
  </div>
</template>
