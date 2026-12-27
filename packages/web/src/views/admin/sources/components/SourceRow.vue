<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Source } from '@/api/admin/config'
import type { useSources } from '../composables/useSources'
import { statusText, type Report } from '../composables/useHealth'
import { introduction } from '../introductions'
import SourceDetail from './SourceDetail.vue'
import PluginOptions from './PluginOptions.vue'
const props = defineProps<{
  row: Source
  group: 'channels' | 'plugins'
  catalog: ReturnType<typeof useSources>
  stats: Report
  open: boolean
}>()
defineEmits<{ toggle: [] }>()
const rowElement = ref<HTMLElement>()
// 在长列表底部展开时，保留行标题与开关，避免详情落到屏幕外。
watch(
  () => props.open,
  async (open) => {
    if (open) {
      await nextTick()
      rowElement.value?.scrollIntoView?.({ block: 'nearest' })
    }
  },
)
const { saved, health, unavailable, custom, remove } = props.catalog
const previous = computed(() => saved(props.group, props.row))
const missing = computed(() => unavailable(props.row, props.group))
const runtime = computed(() => {
  const live = props.stats.live
  if (live) {
    if (live.circuit === 'open') return '冷却中'
    if (live.circuit === 'half_open') return '恢复探测'
    return statusText[live.lastStatus]
  }
  if (!previous.value) return '待保存'
  if (!previous.value.enabled) return '未运行'
  if (missing.value) return '已跳过'
  return health.runtime ? '未加载' : '状态未知'
})
const disabledReason = computed(() =>
  missing.value ? '上游已移除该来源。' : !previous.value ? '请先保存新增的频道。' : '',
)
</script>
<template>
  <article ref="rowElement" class="admin-entry" :class="{ expanded: open }">
    <div class="summary">
      <div class="identity">
        <div class="title">
          <button class="name" :aria-expanded="open" @click="$emit('toggle')">
            <strong>{{ row.name }}</strong>
            <AppIcon name="down" :size="15" />
          </button>
          <span v-if="row.name !== row.id" class="id">{{ row.id }}</span>
        </div>
        <small>{{ introduction(group, row.id) }}</small>
      </div>
      <div class="metrics">
        <div class="metric">
          <span>可用度</span>
          <div v-if="stats.attempts" class="ring availability" :style="{ '--p': stats.available }">
            <strong>{{ stats.available }}</strong>
          </div>
          <strong v-else class="blank">—</strong>
          <small>
            {{
              stats.attempts
                ? stats.successes + ' / ' + stats.attempts + ' 次'
                : health.refreshed
                  ? '无样本'
                  : '暂无数据'
            }}
          </small>
        </div>
        <div class="metric">
          <span>有结果率</span>
          <div v-if="stats.attempts" class="ring hit" :style="{ '--p': stats.hit }">
            <strong>{{ stats.hit }}</strong>
          </div>
          <strong v-else class="blank">—</strong>
          <small v-if="stats.attempts">空 {{ stats.empty }} 次</small>
        </div>
        <div class="metric latency">
          <span>超时 / 失败</span>
          <strong :class="{ bad: stats.timeouts + stats.failures }">
            {{ stats.attempts ? stats.timeouts + ' / ' + stats.failures : '—' }}
          </strong>
          <small v-if="stats.live?.lastAt">最近 {{ stats.live.lastDurationMs }} ms</small>
        </div>
      </div>
      <div class="runtime">
        <span
          :class="{
            bad: stats.cooling || stats.live?.consecutiveFailures,
            good: stats.live?.lastStatus === 'ok',
          }"
        >
          {{ runtime }}
        </span>
        <button class="inspect" :aria-expanded="open" @click="$emit('toggle')">
          <AppIcon :name="open ? 'down' : 'search'" :size="14" />
          {{ open ? '收起' : '详情与试搜' }}
        </button>
      </div>
      <div class="controls">
        <label class="switch">
          <AppSwitch :aria-label="row.id" :disabled="missing && !row.enabled" v-model="row.enabled" />
          {{ missing ? (row.enabled ? '已跳过' : '不可用') : row.enabled ? '已启用' : '已停用' }}
        </label>
        <span v-if="previous && previous.enabled !== row.enabled" class="pending">待保存</span>
        <button class="danger" v-if="group === 'channels' && custom(row)" @click="remove(row)">
          删除
        </button>
      </div>
    </div>
    <PluginOptions
      v-if="group === 'plugins' && ['aipan', 'cyg'].includes(row.id)"
      class="params"
      :plugin="row"
    />
    <SourceDetail
      v-if="open"
      :key="health.version"
      :kind="group === 'channels' ? 'channel' : 'plugin'"
      :id="row.id"
      :days="health.days"
      :stats
      :disabled-reason
    />
  </article>
</template>
<style scoped>
.admin-entry {
  padding: 8px var(--row-inset);
  font-variant-numeric: tabular-nums;
}
@media (hover: hover) {
  .admin-entry:hover {
    background: color-mix(in srgb, var(--accent) 3%, var(--surface));
  }
}
.summary {
  display: grid;
  align-items: center;
  gap: var(--column-gap);
  grid-template-columns: var(--source-columns);
}
.metrics {
  display: contents;
}
.title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 6px;
}
.identity small,
.metric small,
.id,
.runtime,
.metric span {
  font-size: 13px;
  color: var(--muted);
}
.name {
  display: inline-flex;
  gap: 3px;
  text-align: left;
  align-items: center;
  max-width: 100%;
  font-size: 15px;
}
.name:hover strong,
.expanded .name strong {
  color: var(--accent);
}
.name :deep(svg) {
  flex: none;
}
.expanded .name :deep(svg) {
  transform: rotate(180deg);
}
.id {
  font-size: 12px;
}
.identity small {
  line-height: 1.5;
  margin-top: 0;
}
.metric span + small {
  margin-top: 0;
  line-height: 22px;
}
.metric {
  text-align: center;
}
.metric small {
  font-size: 12px;
  line-height: 18px;
  margin-top: 2px;
}
.latency small {
  margin-top: 9px;
}
.metric strong {
  font-size: 16px;
  display: block;
  line-height: 22px;
}
.metric span {
  display: none;
}
.metric .ring {
  position: relative;
  width: 34px;
  height: 34px;
  margin: 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  --ring-color: var(--accent);
  --ring-bg: var(--surface);
  background: conic-gradient(var(--ring-color) var(--p), var(--line) 0);
}
.metric .ring.hit {
  --ring-color: #249985;
}
.metric .ring::before {
  content: '';
  position: absolute;
  inset: 4px;
  border-radius: 50%;
  background: var(--ring-bg);
}
.metric .ring strong {
  position: relative;
  z-index: 1;
  font-size: 11px;
  line-height: 1;
  letter-spacing: -0.2px;
}
.metric > strong.blank {
  line-height: 34px;
  color: var(--muted);
}
@container (min-width: 777px) {
  .title {
    margin-block: -4px 4px;
  }
}
.bad {
  color: var(--error);
}
.good {
  color: color-mix(in srgb, #0a997a 82%, var(--ink));
}
.runtime > span {
  display: inline-flex;
  padding: 2px 8px;
  font-size: 12px;
  line-height: 18px;
  border-radius: 8px;
  background: var(--weak);
  gap: 5px;
  align-items: center;
  font-weight: 600;
}
.runtime > span.bad {
  background: color-mix(in srgb, var(--error) 9%, var(--surface));
}
.runtime > span.good {
  background: color-mix(in srgb, #0b9976 10%, var(--surface));
}
.runtime {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.runtime .inspect {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 13px;
}
.inspect:hover {
  text-decoration: underline;
}
.expanded .inspect svg {
  transform: rotate(180deg);
}
.admin-entry.expanded {
  background: color-mix(in srgb, var(--accent) 3%, var(--surface));
}
.admin-entry:focus-within .name strong {
  color: var(--accent);
}
.runtime > span:before {
  content: '';
  height: 7px;
  width: 7px;
  border-radius: 50%;
  background: currentColor;
}
.runtime button,
.controls button,
.pending {
  font-size: 12px;
}
.pending {
  color: var(--accent);
}
.controls {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 2px;
}
.controls .switch {
  gap: 6px;
  cursor: pointer;
}
.controls .danger {
  color: var(--error) !important;
}
.diagnosis {
  margin-top: 10px;
}
@container (max-width:776px) {
  .summary {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'name controls' 'metrics metrics' 'status status';
    gap: 4px 8px;
  }
  .identity {
    grid-area: name;
    min-width: 0;
  }
  .identity .name strong {
    overflow-wrap: anywhere;
  }
  .identity small {
    font-size: 12px;
    text-wrap: pretty;
  }
  .metrics {
    grid-area: metrics;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: start;
    border-radius: 9px;
    background: var(--weak);
    --ring-bg: var(--weak);
    padding: 6px 0;
    margin-top: 3px;
  }
  .metric {
    padding-inline: 3px;
  }
  .metric .ring {
    width: 30px;
    height: 30px;
  }
  .metric .ring::before {
    inset: 3px;
  }
  .metric > strong.blank {
    line-height: 30px;
  }
  .metric + .metric {
    border-left: var(--edge);
    align-self: stretch;
  }
  .metric strong {
    font-size: 14px;
  }
  .metric span {
    display: block;
    line-height: 17px;
  }
  .runtime {
    grid-area: status;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .controls {
    grid-area: controls;
    align-self: start;
  }
  .controls .switch {
    gap: 0;
    flex-direction: column;
    font-size: 12px;
  }
  .metric small,
  .metric span {
    font-size: 12px;
  }
}
@container (max-width:320px) {
  .metric span,
  .metric small {
    font-size: 11px;
  }
  .runtime {
    gap: 4px;
  }
}
</style>
