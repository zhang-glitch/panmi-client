<script setup lang="ts">
import RetryNote from '@/components/RetryNote.vue'
import { computed, ref, watch } from 'vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import QualityPanel from './components/QualityPanel.vue'
import MetricBars from './components/MetricBars.vue'
import { useStats } from './composables/useStats'
import SearchTrend from './components/SearchTrend.vue'
const periods = { '7': '近 7 天', '30': '近 30 天', '90': '近 90 天', all: '全部历史' }
const { data, busy, error, refresh, range, select } = useStats()
const expanded = ref(false)
const page = ref(1)
const pageSize = 90
const pageCount = computed(() => Math.ceil(data.value!.days.length / pageSize))
const visibleDays = computed(() => {
  const days = data.value!.days
  const end = days.length - (page.value - 1) * pageSize
  return days.slice(Math.max(0, end - pageSize), end).reverse()
})
watch(data, (value) => {
  if (!value) expanded.value = false
  page.value = 1
})
function toggleDays(event: Event) {
  expanded.value = (event.currentTarget as HTMLDetailsElement).open
  page.value = 1
}
</script>
<template>
  <div class="stats">
    <section class="admin-sheet overview">
      <div class="admin-row">
        <div class="guided-heading">
          <h2>搜索与解锁</h2>
          <ConfigHelp topic="stats" term="搜索次数与解锁次数" />
        </div>
        <div class="periods period-picker" aria-label="统计周期" role="group">
          <button
            v-for="(label, key) in periods"
            :key="key"
            :disabled="busy"
            :aria-pressed="key === range"
            :title="key === range ? '重新加载当前时段' : undefined"
            @click="key === range ? refresh() : select(key)"
          >
            {{ label }}
          </button>
        </div>
        <RouterLink class="quiet" to="/admin/reports">举报处理 →</RouterLink>
      </div>
      <div v-if="busy && !data" role="status"><BrandLoading fill /></div>
      <span v-else-if="busy" class="visually-hidden" role="status">加载中</span>
      <RetryNote v-else-if="error" :fill="!data" :message="error" :disabled="busy" @retry="refresh" />
      <template v-if="data">
        <SearchTrend :data />
        <details @toggle="toggleDays">
          <summary>每日明细（北京时间）</summary>
          <template v-if="expanded">
            <div v-if="pageCount > 1" class="pagination">
              <button class="quiet" :disabled="page === 1" @click="page--">上一页</button>
              <span aria-live="polite">{{ page }} / {{ pageCount }} 页</span>
              <button class="quiet" :disabled="page === pageCount" @click="page++">下一页</button>
            </div>
            <div class="daily" :key="page">
              <table>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>搜索</th>
                    <th>解锁</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="d in visibleDays" :key="d.date">
                    <th scope="row">{{ d.date }}</th>
                    <td>{{ d.searches }}</td>
                    <td>{{ d.unlocks }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </details>
      </template>
    </section>
    <template v-if="data">
      <MetricBars title="热门关键词" :rows="data.hot" />
      <MetricBars v-if="!data.quality.length" title="来源成功率" :rows="data.rates" />
      <QualityPanel :rows="data.quality" :period="periods[range]" />
    </template>
  </div>
</template>
<style scoped>
.stats {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: 16px;
  align-items: stretch;
}
.stats:has(.quality) .overview {
  grid-row: 1;
}
.stats:not(:has(.quality)) .overview,
.overview:only-child {
  grid-column: 1/-1;
}
.stats .admin-sheet {
  padding: 20px 22px;
  min-width: 0;
}
.overview .admin-row {
  gap: var(--action-gap);
}
.overview .admin-row .quiet {
  font-size: var(--action-font-compact);
  padding-inline: 10px;
  min-height: var(--action-height);
}
.daily {
  max-height: 310px;
  overflow: auto;
}
thead {
  position: sticky;
  top: 0;
  background: var(--surface);
}
table {
  width: 100%;
  margin-top: 10px;
  font-variant-numeric: tabular-nums;
}
th,
td {
  text-align: right;
  padding: 6px 0;
}
th:first-child {
  text-align: left;
}
summary {
  cursor: pointer;
}
@media (max-width: 960px) {
  .stats {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 650px) {
  .stats .admin-sheet {
    padding: 15px 12px;
  }
  .periods {
    width: 100%;
    order: 2;
  }
  .periods button {
    flex: 1;
    padding-inline: 2px;
    font-size: var(--action-font-small);
  }
  .overview .admin-row .quiet {
    padding-inline: 6px;
  }
}
@media (max-width: 720px) {
  .stats {
    gap: 10px;
  }
  .periods button {
    min-height: 44px;
  }
}
</style>
