<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SearchQuality } from '@/api/admin/stats'
import { qualitySummary } from '../quality'
const props = defineProps<{ rows: SearchQuality[] }>()
const version = ref(0)
const date = ref('')
const versions = computed(() => [...new Set(props.rows.map((r) => r.version))].sort((a, b) => b - a))
const selected = computed(() => props.rows.filter((r) => !version.value || version.value === r.version))
const dates = computed(() => [...new Set(selected.value.map((r) => r.date))])
const summary = computed(() =>
  qualitySummary(selected.value.filter((r) => !date.value || date.value === r.date)),
)
</script>
<template>
  <section class="admin-sheet quality" aria-label="搜索质量">
    <div class="admin-row">
      <h2>搜索质量</h2>
      <template v-if="rows.length">
        <select aria-label="配置版本" v-model.number="version" @change="date = ''">
          <option :value="0">全部配置版本</option>
          <option v-for="v in versions" :key="v" :value="v">配置版本 {{ v }}</option>
        </select>
        <select aria-label="统计日期" v-model="date">
          <option value="">近 7 天</option>
          <option v-for="d in dates" :key="d" :value="d">{{ d }}</option>
        </select>
      </template>
    </div>
    <p v-if="!rows.length">近 7 天暂无搜索质量记录</p>
    <template v-else>
      <p>按北京时间统计首次聚合，不计缓存命中、翻页和补搜。完整返回包含空结果。</p>
      <div class="tiles">
        <div v-for="[label, value, detail] in summary.metrics" :key="label">
          {{ label }}
          <strong>{{ value }}</strong>
          <small>{{ detail }}</small>
        </div>
      </div>
      <h3>聚合耗时</h3>
      <div class="timeline" aria-hidden="true">
        <div v-for="t in summary.latency" :key="t.label" :style="{ width: t.width + '%' }"></div>
      </div>
      <div class="legend">
        <div v-for="t in summary.latency" :key="t.label">
          <span>{{ t.label }}</span>
          <b>{{ t.count }} 次 · {{ t.percent }}</b>
        </div>
      </div>
      <h3>来源健康度</h3>
      <p v-if="!summary.health.length">暂无来源记录</p>
      <div class="health" v-for="src in summary.health" :key="src.name">
        <b>{{ src.name }}</b>
        <div>
          成功率
          <strong>{{ src.successRate }}</strong>
          <small>成功 {{ src.successes }} / 尝试 {{ src.attempts }}</small>
        </div>
        <div>
          空结果率
          <strong>{{ src.emptyRate }}</strong>
          <small>为空 {{ src.empty }} / 成功 {{ src.successes }}</small>
        </div>
        <div>
          超时 {{ src.timeouts }} 次
          <small>失败 {{ src.failures }} 次</small>
        </div>
      </div>
      <h3>补搜效果</h3>
      <p v-if="!summary.pilot">所选范围内尚无补搜记录</p>
      <div class="tiles impact" v-else>
        <div v-for="[label, value, detail] in summary.impact" :key="label">
          {{ label }}
          <strong>{{ value }}</strong>
          <small>{{ detail }}</small>
        </div>
      </div>
    </template>
  </section>
</template>
<style scoped>
.quality {
  grid-column: 1/-1;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
h2 {
  margin-right: auto;
}
h3 {
  font-size: 16px;
  margin: 24px 0 12px;
}
p {
  margin: 12px 0 18px;
}
p,
small {
  color: var(--muted);
  line-height: 1.6;
}
small {
  display: block;
  font-size: 13px;
}
.tiles,
.legend,
.health {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.tiles > div {
  background: var(--weak);
  border-radius: 15px;
  padding: 16px;
}
.tiles strong {
  display: block;
  font-size: 25px;
  line-height: 1.55;
  color: var(--accent);
}
.impact {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.timeline {
  display: flex;
  background: var(--weak);
  height: 10px;
  overflow: hidden;
  border-radius: 10px;
  margin-bottom: 14px;
}
.timeline div,
.legend span:before {
  background: var(--bar);
}
.timeline div:nth-child(1),
.legend div:nth-child(1) {
  --bar: #3279cb;
}
.timeline div:nth-child(2),
.legend div:nth-child(2) {
  --bar: #28ab9f;
}
.timeline div:nth-child(3),
.legend div:nth-child(3) {
  --bar: #e1a047;
}
.timeline div:nth-child(4),
.legend div:nth-child(4) {
  --bar: #cc6580;
}
.legend span {
  color: var(--muted);
  display: block;
  margin-bottom: 6px;
}
.legend span:before {
  content: '';
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 6px;
}
.health {
  border-top: var(--edge);
  padding: 14px 0;
  align-items: center;
  overflow-wrap: anywhere;
}
.health strong {
  color: var(--accent);
}
@media (max-width: 900px) {
  .tiles,
  .legend,
  .health {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .tiles > div {
    padding: 12px;
  }
  .tiles strong {
    font-size: 21px;
  }
  .health b,
  .health > div:last-child,
  .impact > div:last-child {
    grid-column: 1/-1;
  }
  .health > div:last-child {
    display: flex;
    gap: 12px;
    color: var(--muted);
    font-size: 13px;
  }
  .admin-row h2 {
    width: 100%;
  }
}
@media (max-width: 490px) {
  .admin-row select {
    flex: 1 1 110px;
    min-width: 0;
    padding-inline: 7px;
  }
  .admin-row select:first-of-type {
    flex-basis: 126px;
  }
  .tiles,
  .legend {
    gap: 8px;
  }
}
</style>
