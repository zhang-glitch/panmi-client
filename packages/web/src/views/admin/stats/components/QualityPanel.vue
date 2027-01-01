<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import AppSelect from '@/components/AppSelect.vue'
import AppInput from '@/components/AppInput.vue'
import { computed, ref, watch } from 'vue'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import type { SearchQuality, SourceKind } from '@/api/admin/stats'
import { qualitySummary } from '../quality'
const props = defineProps<{ rows: SearchQuality[]; period?: string }>()
const version = ref(0)
const date = ref('')
const versions = computed(() => [...new Set(props.rows.map((r) => r.version))].sort((a, b) => b - a))
const selected = computed(() => props.rows.filter((r) => !version.value || version.value === r.version))
const dates = computed(() => [...new Set(selected.value.map((r) => r.date))])
// 来源搜索、翻页时不重建全部历史日期和版本选项。刷新后清除已移出统计周期的筛选。
const versionOptions = computed(() => [
  { value: 0, label: '全部配置版本' },
  ...versions.value.map((value) => ({ value, label: '配置版本 ' + value })),
])
const dateOptions = computed(() => [
  { value: '', label: props.period || '全部日期' },
  ...dates.value.map((value) => ({ value, label: value })),
])
watch(versions, (items) => {
  if (version.value && !items.includes(version.value)) version.value = 0
})
watch(dates, (items) => {
  if (date.value && !items.includes(date.value)) date.value = ''
})
const summary = computed(() =>
  qualitySummary(selected.value.filter((r) => !date.value || date.value === r.date)),
)
const keyword = ref('')
const order = ref('issues')
const page = ref(1)
const pageSize = 8
const healthHeading = ref<HTMLElement>()
const kind = ref<SourceKind | 'all'>('all')
const labels = { all: '全部', plugin: '插件', channel: '频道', unknown: '未分类' }
const options = computed(() => {
  const counts = { all: summary.value.health.length, plugin: 0, channel: 0, unknown: 0 }
  for (const row of summary.value.health) counts[row.kind]++
  return (Object.keys(labels) as (keyof typeof labels)[])
    .filter((key) => key !== 'unknown' || counts.unknown > 0)
    .map((value) => ({ value, label: labels[value], count: counts[value] }))
})
watch(options, (items) => {
  if (!items.some((item) => item.value === kind.value)) kind.value = 'all'
})
const scoped = computed(() =>
  summary.value.health.filter((row) => kind.value === 'all' || row.kind === kind.value),
)
const hasIssue = (row: { failures: number; timeouts: number }) => row.failures > 0 || row.timeouts > 0
const totalIssues = computed(() => summary.value.health.filter(hasIssue).length)
const issues = computed(() => scoped.value.filter(hasIssue))
const matches = computed(() => {
  const rows = order.value === 'issues' ? issues.value : scoped.value
  const key = keyword.value.toLowerCase()
  const hits = rows.filter((row) => row.name.toLowerCase().includes(key))
  if (order.value === 'issues')
    return hits.sort((a, b) => b.failures + b.timeouts - a.failures - a.timeouts)
  const sign = order.value === 'asc' ? 1 : -1
  return hits.sort((a, b) => sign * (a.successes / (a.attempts || 1) - b.successes / (b.attempts || 1)))
})
const pages = computed(() => Math.ceil(matches.value.length / pageSize))
const visible = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(matches, () => (page.value = 1))
function showAll() {
  if (!scoped.value.length) kind.value = 'all'
  keyword.value = ''
  order.value = 'asc'
}
function showIssues() {
  kind.value = 'all'
  order.value = 'issues'
  keyword.value = ''
  page.value = 1
  healthHeading.value?.scrollIntoView({ block: 'start' })
  healthHeading.value?.focus({ preventScroll: true })
}
function turn(delta: number) {
  page.value += delta
  healthHeading.value?.scrollIntoView({ block: 'start' })
}
</script>
<template>
  <section class="admin-sheet quality" aria-label="搜索质量">
    <div class="admin-row quality-head">
      <div class="guided-heading">
        <h2>搜索质量</h2>
        <ConfigHelp topic="stats" />
      </div>
      <button v-if="totalIssues" class="link" @click="showIssues">
        异常来源 {{ totalIssues }}
        <AppIcon name="down" :size="16" />
      </button>
      <template v-if="rows.length">
        <AppSelect
          aria-label="配置版本"
          v-model="version"
          @change="date = ''"
          :options="versionOptions"
        />
        <AppSelect aria-label="统计日期" v-model="date" :options="dateOptions" />
      </template>
    </div>
    <p v-if="!rows.length">{{ period }}暂无搜索质量记录</p>
    <template v-else>
      <p>按北京时间统计首次聚合，不计缓存命中、翻页和进度查询。完整返回包含空结果。</p>
      <div class="tiles">
        <div v-for="[label, value, detail] in summary.metrics" :key="label">
          {{ label }}
          <strong>{{ value }}</strong>
          <small>{{ detail }}</small>
        </div>
      </div>
      <div class="guided-heading metric-heading">
        <h3>聚合耗时</h3>
        <ConfigHelp topic="stats" term="部分返回与聚合耗时" />
      </div>
      <div class="latency">
        <div class="timeline" aria-hidden="true">
          <div v-for="t in summary.latency" :key="t.label" :style="{ width: t.width + '%' }"></div>
        </div>
        <div class="legend">
          <div v-for="t in summary.latency" :key="t.label">
            <span>{{ t.label }}</span>
            <b>{{ t.count }} 次 · {{ t.percent }}</b>
          </div>
        </div>
      </div>
      <div class="admin-row metric-heading">
        <div class="guided-heading">
          <h3 ref="healthHeading" tabindex="-1">来源健康度</h3>
          <ConfigHelp topic="stats" term="来源健康度" />
        </div>
        <RouterLink class="link" to="/admin/sources">管理来源与试搜 →</RouterLink>
      </div>
      <template v-if="summary.health.length">
        <div class="health-filters">
          <SourceSegments v-model="kind" :options aria-label="来源类型" />
          <AppInput
            v-model.trim="keyword"
            type="search"
            placeholder="搜索来源名称"
            aria-label="搜索来源名称"
            clearable
          />
          <AppSelect
            aria-label="健康度筛选"
            v-model="order"
            :options="{
              issues: '仅异常 · ' + issues.length,
              asc: '全部 · 成功率从低到高',
              desc: '全部 · 成功率从高到低',
            }"
          />
        </div>
        <p aria-live="polite" v-if="scoped.length">
          共 {{ scoped.length }} 个来源，{{ issues.length }} 个出现超时或失败
          <span v-if="keyword">，匹配 {{ matches.length }} 个</span>
        </p>
        <p v-if="!matches.length">
          {{ !scoped.length ? '暂无该类型的来源记录' : keyword ? '没有匹配的来源' : '暂无异常来源' }}
          <button class="link" @click="showAll">
            {{ scoped.length && kind !== 'all' ? '查看全部' + labels[kind] : '查看全部' }}
          </button>
        </p>
      </template>
      <p v-if="!summary.health.length">暂无来源记录</p>
      <div class="health" v-for="src in visible" :key="src.kind + ':' + src.name">
        <b>
          <RouterLink
            v-if="src.kind !== 'unknown'"
            class="link"
            :title="src.name"
            :to="{ path: '/admin/sources', query: { kind: src.kind, id: src.name } }"
          >
            {{ src.name }}
          </RouterLink>
          <span v-else :title="src.name">{{ src.name }}</span>
          <small v-if="kind === 'all'">{{ labels[src.kind] }}</small>
        </b>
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
      <div class="pagination" v-if="pages > 1">
        <button class="quiet" :disabled="page <= 1" @click="turn(-1)">上一页</button>
        <span aria-live="polite">{{ page }} / {{ pages }} 页</span>
        <button class="quiet" :disabled="page >= pages" @click="turn(1)">下一页</button>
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
.quality-head .link {
  display: inline-flex;
  align-items: center;
  gap: var(--action-tight-gap);
}
.metric-heading {
  margin-block: 16px 8px;
  gap: 2px 8px;
}
.metric-heading.guided-heading {
  display: flex;
  gap: 0;
}
h3 {
  font-size: 16px;
  margin: 0;
}
p {
  margin: 8px 0 12px;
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
  border-radius: 11px;
  padding: 12px 14px;
}
.tiles strong {
  display: block;
  font-size: 25px;
  line-height: 1.55;
  color: var(--accent);
}
.latency {
  background: var(--weak);
  border-radius: 11px;
  padding: 12px 14px;
}
.timeline {
  display: flex;
  background: var(--surface);
  height: 10px;
  overflow: hidden;
  border-radius: 10px;
  margin-bottom: 12px;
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
  color: var(--secondary);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 13px;
}
.legend span:before {
  content: '';
  display: inline-block;
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
}
.legend b {
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}
.health {
  border-top: var(--edge);
  padding: 10px 0;
  align-items: center;
  overflow-wrap: anywhere;
}
.health strong {
  color: var(--accent);
}
.health b {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}
.health b :is(a, span) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 链接用块级文本省略，避免触屏的居中 flex 同时裁掉首尾。 */
.health b a.link {
  display: block;
  align-content: center;
  min-height: var(--action-height);
  text-align: left;
}
@media (max-width: 900px) {
  .tiles,
  .legend,
  .health {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .latency {
    padding: 10px 12px;
  }
  .tiles > div {
    padding: 12px;
  }
  .tiles strong {
    font-size: 21px;
  }
  .health {
    gap: 4px 10px;
  }
  .health b,
  .health > div:last-child {
    grid-column: 1 / -1;
    color: var(--muted);
    font-size: 13px;
  }
  .health > div:last-child {
    display: flex;
    align-items: center;
    gap: 12px;
  }
}
@media (max-width: 720px) {
  .quality-head {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px 8px;
  }
  .quality-head .link {
    justify-self: end;
    min-height: var(--action-height);
    font-size: var(--action-font-compact);
  }
  .quality-head .app-select {
    grid-row: 2;
    width: 100%;
    min-width: 0;
  }
  .quality-head :deep(.el-select__wrapper) {
    padding-inline: 7px;
    font-size: 13px;
    gap: 2px;
  }
  .tiles,
  .legend {
    gap: 8px;
  }
}
.health-filters {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 210px;
  align-items: center;
  gap: 12px;
}
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  padding-top: 12px;
}
h3 {
  scroll-margin-top: 20px;
}
.health b small {
  flex: none;
  font-weight: 400;
  font-size: 12px;
  color: var(--muted);
}
.health-filters :deep(.app-select) {
  width: 100%;
}
@media (max-width: 850px) {
  .health-filters {
    grid-template-columns: minmax(0, 1fr) 210px;
  }
  .health-filters .source-segments {
    grid-column: 1/-1;
  }
}
@media (max-width: 550px) {
  .health-filters {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
