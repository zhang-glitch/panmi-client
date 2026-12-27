<script setup lang="ts">
import ActionButton from '@/components/ActionButton.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import QualityPanel from './components/QualityPanel.vue'
import MetricBars from './components/MetricBars.vue'
import { useStats } from './composables/useStats'
const { data, busy, error, refresh } = useStats()
</script>
<template>
  <div class="stats">
    <section class="admin-sheet">
      <div class="admin-row">
        <div class="guided-heading">
          <h2>近 7 天</h2>
          <ConfigHelp topic="stats" term="搜索次数与解锁次数" />
        </div>
        <ActionButton :busy="!!data && busy" :disabled="busy" @click="refresh">
          {{ error ? '重试' : '刷新' }}
        </ActionButton>
        <RouterLink class="quiet" to="/admin/reports">举报处理 →</RouterLink>
      </div>
      <p v-if="busy && !data" role="status"><BrandLoading /></p>
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="data">
        <div class="totals">
          <div>
            搜索次数
            <strong>{{ data.searches.toLocaleString('zh-CN') }}</strong>
          </div>
          <div>
            解锁次数
            <strong>{{ data.unlocks.toLocaleString('zh-CN') }}</strong>
          </div>
        </div>
        <details>
          <summary>每日明细（北京时间）</summary>
          <table>
            <thead>
              <tr>
                <th>日期</th>
                <th>搜索</th>
                <th>解锁</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in data.days" :key="d.date">
                <th scope="row">{{ d.date }}</th>
                <td>{{ d.searches }}</td>
                <td>{{ d.unlocks }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </section>
    <template v-if="data">
      <QualityPanel v-if="data.quality" :rows="data.quality" />
      <MetricBars title="热门关键词" :rows="data.hot" />
      <MetricBars v-if="!data.quality" title="来源成功率" :rows="data.rates" />
    </template>
  </div>
</template>
<style scoped>
.stats,
.totals {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
.stats > section:first-child {
  grid-column: 1/-1;
}
.stats > .quality + section:last-child {
  grid-column: 1/-1;
}
.stats > section:first-child .admin-row {
  gap: 6px 10px;
}
.totals {
  margin: 12px 0 4px;
}
.totals div {
  border-radius: 11px;
  background: var(--tint);
  padding: 10px 14px;
  display: flex;
  gap: 4px 12px;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
}
.totals strong {
  display: block;
  font-size: 25px;
  font-variant-numeric: tabular-nums;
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
@media (max-width: 760px) {
  .stats {
    grid-template-columns: minmax(0, 1fr);
  }
  .totals {
    gap: 10px;
  }
  .totals div {
    padding: 8px;
    flex-direction: column;
    gap: 0;
  }
  .totals strong {
    font-size: 23px;
  }
}
@media (max-width: 360px) {
  .stats .admin-row .quiet {
    font-size: 13px;
    padding-inline: 8px;
  }
}
</style>
