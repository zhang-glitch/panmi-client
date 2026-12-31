<script setup lang="ts">
import ActionLink from '@/components/ActionLink.vue'
import StatusDot from '@/components/StatusDot.vue'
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
  if (!previous.value) return '新增'
  if (!previous.value.enabled) return ''
  if (missing.value) return '已跳过'
  return health.runtime ? '未加载' : '状态未知'
})
const runtimeTone = computed(() => {
  const { live, cooling } = props.stats
  if (live?.circuit === 'half_open') return 'processing'
  if (cooling || missing.value || live?.lastStatus === 'failed' || live?.lastStatus === 'timeout')
    return 'error'
  return live?.lastStatus === 'ok' ? 'success' : 'default'
})
const disabledReason = computed(() =>
  missing.value ? '上游已移除该来源。' : !previous.value ? '请先保存新增的频道。' : '',
)
</script>
<template>
  <article
    ref="rowElement"
    class="admin-entry source-row"
    :class="{ expanded: open, modified: previous && previous.enabled !== row.enabled }"
  >
    <div class="summary">
      <div class="identity">
        <div class="title">
          <button class="name" :aria-expanded="open" @click="$emit('toggle')">
            <strong :title="row.name" :class="{ lowercase: /^[a-z]+$/.test(row.name) }">
              {{ row.name }}
            </strong>
            <AppIcon name="down" :size="15" />
          </button>
          <span v-if="open && row.name !== row.id" class="id">{{ row.id }}</span>
        </div>
        <small :title="introduction(group, row.id)">{{ introduction(group, row.id) }}</small>
      </div>
      <div v-if="!stats.attempts" class="no-stats">
        {{ health.refreshed ? '无样本' : '暂无数据' }}
        <small v-if="stats.live?.lastAt">最近 {{ stats.live.lastDurationMs }} ms</small>
      </div>
      <div v-else class="metrics">
        <div class="metric">
          <span>可用度</span>
          <div class="rate availability" :style="{ '--p': stats.available }">
            <strong>{{ stats.available }}</strong>
          </div>
          <small>{{ stats.successes }} / {{ stats.attempts }} 次</small>
        </div>
        <div class="metric">
          <span>有结果率</span>
          <div class="rate hit" :style="{ '--p': stats.hit }">
            <strong>{{ stats.hit }}</strong>
          </div>
          <small>空 {{ stats.empty }} 次</small>
        </div>
        <div class="metric latency">
          <span>超时 / 失败</span>
          <strong :class="{ bad: stats.timeouts + stats.failures }">
            {{ stats.timeouts + ' / ' + stats.failures }}
          </strong>
          <small v-if="stats.live?.lastAt">最近 {{ stats.live.lastDurationMs }} ms</small>
        </div>
      </div>
      <div class="runtime">
        <StatusDot v-if="runtime" :type="runtimeTone">{{ runtime }}</StatusDot>
        <button class="inspect link" :aria-expanded="open" @click="$emit('toggle')">
          <AppIcon :name="open ? 'down' : 'search'" :size="14" />
          {{ open ? '收起' : '详情与试搜' }}
        </button>
      </div>
      <div class="controls">
        <label class="switch">
          <AppSwitch :aria-label="row.id" :disabled="missing && !row.enabled" v-model="row.enabled" />
          <StatusDot v-if="missing && (!row.enabled || runtime !== '已跳过')" type="error">
            {{ row.enabled ? '已跳过' : '不可用' }}
          </StatusDot>
        </label>
        <span
          v-if="previous && previous.enabled !== row.enabled"
          class="pending"
          role="img"
          :aria-label="row.enabled ? '将启用，尚未保存' : '将停用，尚未保存'"
          :title="row.enabled ? '保存后启用' : '保存后停用'"
        />
        <ActionLink danger v-if="group === 'channels' && custom(row)" @click="remove(row)">
          删除
        </ActionLink>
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
  padding: 7px var(--row-inset);
  font-variant-numeric: tabular-nums;
}
@media (hover: hover) {
  .admin-entry:hover {
    background: color-mix(in srgb, var(--accent) 3%, var(--surface));
  }
}
.no-stats {
  grid-column: 2 / 5;
  color: var(--muted);
  text-align: center;
  font-size: 13px;
}
@container (max-width:776px) {
  .summary .no-stats {
    grid-area: metrics;
    text-align: left;
    font-size: 12px;
  }
}
.summary {
  display: grid;
  align-items: center;
  gap: var(--column-gap);
  grid-template-columns: var(--source-columns);
}
.identity {
  min-width: 0;
}
.source-row:not(.expanded) .name strong,
.source-row:not(.expanded) .identity small {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  line-height: 1.45;
  min-height: 1lh;
}
/* 纯小写名称按 x 字高居中，按钮仍保留完整行高。 */
.name strong.lowercase {
  text-box: trim-both ex alphabetic;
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
.metric {
  min-width: 0;
  text-align: center;
}
.metric small {
  display: block;
  font-size: 13px;
  line-height: 18px;
  margin-top: 5px;
  color: var(--muted);
}
.metric strong {
  font-size: 16px;
  display: block;
  line-height: 23px;
}
.metric span {
  display: none;
}
.rate {
  --fill: var(--accent);
}
.rate.hit {
  --fill: light-dark(#168975, #48cbb3);
}
.rate strong {
  white-space: nowrap;
}
.rate::after {
  content: '';
  display: block;
  width: min(62px, 78%);
  height: 3px;
  margin: 5px auto 0;
  border-radius: 4px;
  background: linear-gradient(to right, var(--fill) var(--p), var(--line) var(--p));
}
.metric.latency small {
  margin-top: 13px;
}
@container (width > 776px) {
  .summary {
    min-height: 54px;
  }
  .controls:has(.row-action) {
    flex-direction: row;
    justify-content: center;
  }
  .title {
    margin-block: -4px 4px;
  }
}
.bad {
  color: var(--error);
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
.expanded .inspect svg {
  transform: rotate(180deg);
}
.admin-entry.expanded {
  background: color-mix(in srgb, var(--accent) 3%, var(--surface));
}
.admin-entry:focus-within .name strong {
  color: var(--accent);
}
.runtime button,
.controls button {
  font-size: var(--action-font-small);
}
/* 标注具体改动，不加文字行，切换前后开关位置保持不变。 */
.source-row.modified {
  box-shadow: inset 3px 0 var(--accent);
  background: color-mix(in srgb, var(--tint) 40%, var(--surface));
}
.controls .switch {
  position: relative;
}
.controls {
  position: relative;
}
.pending {
  position: absolute;
  top: 14px;
  right: calc(50% - 32px);
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}
@container (max-width:776px) {
  .controls .pending {
    right: auto;
    left: -8px;
    top: 19px;
  }
  .source-row.modified {
    box-shadow: none;
  }
}
.controls {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 2px;
}
.controls .switch {
  gap: 6px;
  min-height: 34px;
  cursor: pointer;
}
.diagnosis {
  margin-top: 10px;
}
@container (max-width:776px) {
  .admin-entry {
    padding-block: 6px;
  }
  .summary {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'name controls' 'metrics metrics' 'status status';
    gap: 4px 8px;
  }
  .summary .no-stats {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 9px;
    background: var(--weak);
  }
  .summary .no-stats,
  .metrics {
    min-height: 85px;
  }
  .controls {
    flex-direction: row;
  }
  .identity {
    grid-area: name;
    min-width: 0;
  }
  .expanded .identity .name strong {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .identity small {
    font-size: 12px;
    min-height: 2lh;
  }
  .source-row:not(.expanded) .identity small {
    display: -webkit-box;
    white-space: normal;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .metrics {
    grid-area: metrics;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: start;
    border-radius: 9px;
    background: var(--weak);
    padding: 6px 0;
  }
  .metric {
    padding-inline: 3px;
  }
  .metric + .metric {
    border-left: var(--edge);
    align-self: stretch;
  }
  .metric strong {
    font-size: 16px;
    margin-top: 2px;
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
  .runtime .inspect:only-child {
    margin-left: auto;
  }
  .controls {
    grid-area: controls;
    @media (min-width: 721px) {
      align-self: start;
    }
  }
  .controls .switch {
    gap: 0;
    flex-direction: column;
    min-height: 44px;
    justify-content: center;
    font-size: 12px;
  }
  .metric small,
  .metric span {
    font-size: 12px;
  }
}
@container (max-width:320px) {
  .runtime {
    gap: 4px;
  }
}
</style>
