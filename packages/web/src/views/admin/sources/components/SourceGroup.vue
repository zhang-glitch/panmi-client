<script setup lang="ts">
import ActionLink from '@/components/ActionLink.vue'
import CreateAction from '@/modules/admin/CreateAction.vue'
import AppInput from '@/components/AppInput.vue'
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { ref, watch, computed, nextTick, toRef } from 'vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
import type { Source, Sources } from '@/api/admin/config'
import SourceRow from './SourceRow.vue'
import AppSelect from '@/components/AppSelect.vue'
import { orders } from '../composables/useHealth'
import { groups, idOf, useSourceGroup, type useSources } from '../composables/useSources'
const props = defineProps<{
  group: keyof Sources
  value: Sources
  catalog: ReturnType<typeof useSources>
}>()
const { channel, duplicate, preview, health, add, count } = props.catalog
const { query, filter, rows, drives, filtered, batch, targetsFor, order, info, issues, sampled } =
  useSourceGroup(toRef(props, 'value'), props.group, props.catalog)
const opened = ref(query.value)
const batchActions = computed(() => [true, false].filter((enabled) => targetsFor(enabled).length))
const metrics = computed(() => [
  { key: '参与搜索', icon: 'layers', n: count(props.group) },
  { key: '有调用', icon: 'trend', n: sampled.value },
  { key: '有异常', icon: 'bell', n: issues.value },
  { key: '无样本', icon: 'historyRank', n: props.value[props.group].length - sampled.value },
])
const states = { 全部: '全部状态', 参与搜索: '参与搜索', 已停用: '已停用', 不可用: '不可用' }
const filters = computed(() =>
  health.refreshed ? { ...states, 有调用: '有调用', 有异常: '有异常', 无样本: '无样本' } : states,
)
function clearFilters() {
  filter.value = '全部'
  query.value = ''
}
const adding = ref(!!channel.value)
const channelField = ref<InstanceType<typeof AppInput>>()
const page = ref(1)
const listStart = ref<HTMLElement>()
const pageSize = 16
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize)))
const visible = computed(
  () => rows.value.slice((page.value - 1) * pageSize, page.value * pageSize) as Source[],
)
watch([query, filter, order, () => health.period], () => (page.value = 1), { flush: 'sync' })
// 在吸顶工具栏中改变筛选或展开新增表单时，回到匹配数和第一条结果。
watch(
  [query, filter, order, adding],
  () => {
    listStart.value?.scrollIntoView?.({ block: 'nearest' })
  },
  { flush: 'post' },
)
watch(
  adding,
  (open) => {
    if (open) channelField.value?.focus()
  },
  { flush: 'post' },
)
watch(totalPages, (n) => (page.value = Math.min(n, page.value)))
async function turn(n: number) {
  page.value = n
  await nextTick()
  listStart.value?.scrollIntoView?.({ block: 'start' })
}
function cancelAdd() {
  channel.value = ''
  adding.value = false
}
function addChannel() {
  order.value = 'catalog'
  clearFilters()
  add()
  adding.value = false
  if (totalPages.value > 1) void turn(totalPages.value)
}
</script>
<template>
  <template v-if="group !== 'panTypes'">
    <div class="overview">
      <button
        v-for="m in metrics"
        :key="m.key"
        :aria-pressed="filter === m.key"
        :disabled="!health.refreshed && m.key !== '参与搜索'"
        @click="filter = filter === m.key ? '全部' : m.key"
      >
        <span>
          <AppIcon :name="m.icon" :size="18" />
          {{ m.key }}
        </span>
        <strong :class="{ warn: m.key === '有异常' && m.n }">
          {{ health.refreshed || m.key === '参与搜索' ? m.n : '—' }}
        </strong>
      </button>
    </div>
    <div class="monitor">
      <span v-if="health.error" role="alert">
        {{ health.error }} · 数据未更新
        <button class="link" :disabled="health.busy" @click="health.refresh()">重试</button>
      </span>
      <span v-else-if="!health.runtime">
        {{ health.busy ? '正在读取运行状态…' : '运行状态暂不可用' }}
      </span>
      <span v-else-if="health.runtime.version !== health.version" class="warn">
        当前运行配置与已保存的版本不一致
      </span>
    </div>
  </template>
  <div ref="listStart" aria-hidden="true"></div>
  <div class="source-toolbar" :class="{ drives: group === 'panTypes' }">
    <AppInput
      clearable
      class="filter"
      type="search"
      v-model.trim="query"
      :aria-label="'搜索' + groups[group]"
      :placeholder="group === 'panTypes' ? '搜索网盘类型' : '名称、ID 或功能'"
    />
    <div v-if="group === 'panTypes'" class="drive-states">
      <button
        v-for="name in ['全部', '参与搜索', '已停用', '不可用']"
        :key="name"
        class="chip"
        :aria-pressed="filter === name"
        @click="filter = name"
      >
        {{ name }}
      </button>
    </div>
    <template v-else>
      <AppSelect mobile-sheet v-model="filter" aria-label="来源状态" :options="filters" />
      <AppSelect mobile-sheet v-model="order" aria-label="来源排序" :options="orders" />
    </template>
    <CreateAction
      v-if="group === 'channels'"
      @click="adding = !adding"
      :aria-expanded="adding || !!channel"
      :disabled="!!channel || !preview?.currentVersion"
    >
      新增频道
    </CreateAction>
    <slot />
  </div>
  <form
    v-if="group === 'channels' && (adding || channel)"
    class="pending-entry channel-entry"
    @keydown.esc.prevent="cancelAdd"
    @submit.prevent="addChannel"
  >
    <label>
      <span class="required-label">频道标识</span>
      <AppInput
        ref="channelField"
        :aria-invalid="duplicate || undefined"
        :aria-describedby="duplicate ? 'channel-duplicate' : undefined"
        required
        pattern="[A-Za-z0-9_]{1,64}"
        validation-hint="请使用英文、数字或下划线"
        maxlength="64"
        placeholder="直接填写标识，无需 @"
        aria-label="频道标识"
        v-model.trim="channel"
      />
      <span class="input-problem" role="alert" id="channel-duplicate" v-if="duplicate">标识已存在</span>
    </label>
    <button type="button" class="quiet" @click="cancelAdd">取消添加</button>
    <button class="primary" :disabled="!channel || duplicate">添加到草稿</button>
  </form>
  <div class="admin-row source-summary">
    <div class="summary-count">
      <span role="status">匹配 {{ rows.length }} 项</span>
      <ConfigHelp v-if="group !== 'panTypes'" topic="health" label="统计说明">
        <p class="hint">
          <span v-if="health.runtime">运行版本 v{{ health.runtime.version }} ·</span>
          <span v-if="health.refreshed">更新于 {{ health.refreshed }}</span>
        </p>
      </ConfigHelp>
      <button v-if="filtered" class="link" @click="clearFilters">清除筛选</button>
    </div>
    <div v-if="batchActions.length" class="admin-row bulk">
      <ActionLink
        v-for="enabled in batchActions"
        :key="String(enabled)"
        :danger="!enabled"
        @click="batch(enabled)"
      >
        {{ enabled ? '批量启用' : '批量停用' }}
        <span>{{ targetsFor(enabled).length }}</span>
      </ActionLink>
    </div>
  </div>
  <OrderedList
    v-if="group === 'panTypes'"
    :items="drives"
    :disabled="filtered"
    :identify="idOf"
    @change="value.panTypes = $event"
  >
    <template #default="{ row }">
      <span class="grow">{{ row.label }}</span>
      <label class="switch">
        <AppSwitch v-model="row.enabled" :aria-label="row.label" />
        {{ row.enabled ? '已启用' : '已停用' }}
      </label>
    </template>
  </OrderedList>
  <div v-else class="source-list">
    <div class="legend" v-if="visible.length">
      <span>{{ groups[group] }}与功能</span>
      <div>
        <ConfigHelp topic="health" term="可用度与有结果率" label="可用度" />
      </div>
      <span>有结果率</span>
      <span>超时 / 失败</span>
      <div>
        <ConfigHelp topic="health" term="有异常与最近状态" label="最近状态" />
      </div>
      <span>搜索开关</span>
    </div>
    <SourceRow
      v-for="row in visible"
      :key="row.id"
      :row
      :catalog
      :group
      :stats="info(row)"
      :open="opened === row.id"
      @toggle="opened = opened === row.id ? '' : row.id"
    />
  </div>
  <p class="empty" v-if="!rows.length">没有匹配的来源</p>
  <div class="admin-row source-pages" v-if="group !== 'panTypes' && totalPages > 1">
    <button class="quiet" :disabled="page === 1" @click="turn(page - 1)">上一页</button>
    <span role="status">{{ page }} / {{ totalPages }} 页</span>
    <button class="quiet" :disabled="page === totalPages" @click="turn(page + 1)">下一页</button>
  </div>
</template>
<style scoped>
.overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.overview button {
  --tone: var(--accent);
  background: color-mix(in srgb, var(--tone) 5%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--tone) 14%, var(--surface));
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 9px 6px;
  gap: 12px;
  line-height: 1.4;
}
.overview button:nth-child(2) {
  --tone: color-mix(in srgb, #0b9976 84%, var(--ink));
}
.overview button:nth-child(3):has(.warn) {
  --tone: var(--error);
}
.overview button:nth-child(4) {
  --tone: var(--muted);
}
@media (hover: hover) and (pointer: fine) {
  .overview button:hover {
    border-color: var(--tone);
    background: color-mix(in srgb, var(--tone) 10%, var(--surface));
  }
}
.overview button[aria-pressed='true'] {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone) 10%, var(--surface));
  box-shadow: inset 0 0 0 1px var(--tone);
}
.overview span {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--secondary);
  font-size: 14px;
}
.overview svg {
  color: var(--tone);
}
.overview strong {
  font-size: 21px;
  font-variant-numeric: tabular-nums;
}
.overview .warn,
.monitor .warn {
  color: var(--error);
}
.monitor {
  display: flex;
  align-items: center;
  gap: 0 14px;
  flex-wrap: wrap;
  margin-top: 2px;
  color: var(--muted);
  font-size: 12px;
}
.monitor:empty {
  display: none;
}
@container (max-width:520px) {
  .summary-count {
    gap: 0 4px;
  }
  .summary-count :deep(.config-help span) {
    display: none;
  }
}
.source-list {
  --source-columns: minmax(0, 2.8fr) repeat(2, 1fr) 1.06fr 1fr 88px;
  --column-gap: 8px;
  --row-inset: clamp(6px, 1.4cqi, 16px);
}
.source-list:not(:has(.metrics, .no-stats small)) {
  --source-columns: minmax(0, 1fr) 180px 88px;
}
.source-list:not(:has(.metrics, .no-stats small)) .legend > :nth-child(n + 2):nth-child(-n + 4),
.source-list:not(:has(.metrics, .no-stats small)) :deep(.no-stats) {
  display: none;
}
.legend {
  display: grid;
  align-items: center;
  position: sticky;
  top: var(--source-toolbar-height);
  z-index: 2;
  gap: var(--column-gap);
  grid-template-columns: var(--source-columns);
  padding: 2px var(--row-inset);
  font-size: 13px;
  line-height: 20px;
  background: var(--weak);
  box-shadow: none;
  color: var(--secondary);
  border-radius: 9px;
  font-weight: 600;
}
.legend > :not(:first-child) {
  display: flex;
  justify-content: center;
  align-items: center;
}
.legend :deep(button.config-help) {
  flex-direction: row-reverse;
  padding-inline: 5px;
  gap: 3px;
  line-height: inherit;
  font-weight: inherit;
  color: inherit;
}
.legend :deep(button.config-help svg) {
  color: var(--accent);
}
.source-summary {
  color: var(--muted);
  font-size: 13px;
  gap: 4px 8px;
  margin-bottom: 6px;
}
.summary-count {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.source-toolbar {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) 148px 168px auto;
  grid-auto-columns: auto;
  grid-auto-flow: column;
  gap: var(--action-gap);
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--surface);
  padding: 6px 0;
  min-height: var(--source-toolbar-height);
}
.source-toolbar:not(:has(> .create-action)) {
  grid-template-columns: minmax(0, 1fr) 148px 168px;
}
.source-toolbar.drives:not(:has(> .create-action)) {
  grid-template-columns: minmax(0, 1fr) auto;
}
.source-toolbar :deep(.app-input.filter),
.source-toolbar :deep(.app-select) {
  width: 100%;
  min-width: 0;
}
.source-toolbar :deep(.mobile-picker) {
  justify-content: space-between;
  background: var(--surface);
  border: var(--edge);
  border-radius: 10px;
  padding: 0 10px;
  gap: 3px;
  min-height: 38px;
  font-size: 13px;
}
.source-toolbar :deep(.mobile-picker span) {
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.drive-states {
  display: flex;
  justify-content: space-between;
}
.pending-entry {
  margin: 8px 0 12px;
}
@media (max-width: 1200px) {
  .source-toolbar :deep(button.back-top) {
    position: static;
    width: 40px;
    height: 40px;
    box-shadow: none;
    border-radius: 10px;
    background: var(--tint);
  }
}
.empty {
  text-align: center;
  padding: 26px 0;
  color: var(--muted);
}
@container (max-width: 776px) {
  .source-list {
    --row-inset: 2px;
  }
  .legend {
    display: none;
  }
  .source-toolbar {
    box-shadow: 0 1px var(--line);
  }
  .overview button {
    gap: 8px;
  }
  .overview span {
    font-size: 13px;
  }
  .overview strong {
    font-size: 19px;
  }
  .overview svg {
    display: none;
  }
  .source-toolbar,
  .source-toolbar:not(:has(> .create-action)),
  .source-toolbar.drives:not(:has(> .create-action)) {
    grid-auto-flow: row;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.13fr);
  }
  .source-toolbar:has(.back-top):not(.drives) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.23fr) 40px;
  }
  .source-toolbar.drives:has(.back-top):not(:has(> .create-action)) {
    grid-template-columns: minmax(0, 1fr) 40px;
  }
  .source-toolbar.drives:has(.back-top) :deep(.app-input.filter) {
    grid-column: 1;
  }
  .source-toolbar.drives :deep(.back-top) {
    grid-area: 1/2;
  }
  .source-toolbar :deep(.app-input.filter),
  .drive-states {
    grid-column: 1/-1;
  }
  .source-toolbar:has(> .create-action) :deep(.app-input.filter) {
    width: calc(100% - 112px);
  }
  .source-toolbar > .create-action {
    position: absolute;
    right: 0;
    top: 7px;
    padding: 0;
  }
}
@container (max-width: 500px) {
  .overview {
    gap: 5px;
  }
  .overview button {
    flex-direction: column;
    gap: 2px;
    padding: 5px 0;
  }
  .overview span {
    font-size: 12px;
  }
  .monitor {
    gap: 0 7px;
    font-size: 11px;
  }
  .source-summary .bulk {
    gap: 6px;
    margin-left: auto;
  }
  .source-summary .bulk button {
    padding: 0 7px;
    font-size: var(--action-font-compact);
  }
  .source-summary {
    font-size: 12px;
  }
  .source-toolbar {
    gap: var(--action-compact-gap);
  }
}
@container (max-width: 300px) {
  .source-toolbar :deep(.el-input__inner::placeholder) {
    font-size: 13px;
  }
  .source-toolbar:has(> .create-action) :deep(.app-input.filter) {
    width: calc(100% - 102px);
  }
  .source-toolbar :deep(.mobile-picker) {
    padding-inline: 5px;
    gap: 1px;
  }
}
.source-pages {
  padding-top: 10px;
}
.source-toolbar .chip {
  font-size: var(--action-font-compact);
  min-height: var(--action-height);
}
.source-toolbar .filter :deep(.el-input__wrapper) {
  border-radius: 10px;
}
.source-list :deep(.admin-entry) {
  scroll-margin-block: 105px 170px;
}

.bulk {
  gap: 8px;
}
.bulk button {
  display: flex;
  align-items: center;
  gap: var(--action-icon-gap);
  font-size: var(--action-font-compact);
  padding: 0 10px;
  border-radius: 9px;
  min-height: max(40px, var(--action-height));
}
.bulk span {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
