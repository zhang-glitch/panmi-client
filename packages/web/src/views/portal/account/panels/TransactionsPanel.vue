<script setup lang="ts">
import { watch } from 'vue'
import { getTransactions } from '@/api/points'
import { useSessionStore } from '@/stores/session'
import { useRecords } from '@/modules/records/useRecords'
import RecordFooter from '../components/RecordFooter.vue'
const { rows, loading, error, cursor, next, refilter } = useRecords(
  getTransactions,
  useSessionStore().accountCache.transactions,
)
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
  <article class="account-row" v-for="entry in rows" :key="entry.id">
    <div>
      {{ labels[entry.kind] }}
      <small v-if="entry.note">{{ entry.note }}</small>
      <small>
        <time :datetime="entry.createdAt">{{ clock.format(new Date(entry.createdAt)) }}</time>
      </small>
    </div>
    <b :class="{ credit: entry.delta > 0 }">{{ entry.delta > 0 ? '+' : '' }}{{ entry.delta }}</b>
    <span>余额 {{ entry.balance }}</span>
  </article>
  <RecordFooter
    title="暂无积分流水"
    :loading
    :error
    :cursor
    :empty="!rows.length"
    @next="next"
  ></RecordFooter>
</template>
