<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { ref, watch, computed, nextTick, toRef } from 'vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
import type { Sources } from '@/api/admin/config'
import PluginOptions from './PluginOptions.vue'
import { groups, idOf, nameOf, useSourceGroup, type useSources } from '../composables/useSources'
const props = defineProps<{
  group: keyof Sources
  value: Sources
  catalog: ReturnType<typeof useSources>
}>()
const { channel, duplicate, preview, unavailable, add, remove, custom } = props.catalog
const { query, filter, rows, drives, filtered, batch, targetsFor } = useSourceGroup(
  toRef(props, 'value'),
  props.group,
  unavailable,
)
const adding = ref(!!channel.value)
const page = ref(1)
const toolbar = ref<HTMLElement>()
const pageSize = 16
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize)))
const visible = computed(() => rows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([query, filter], () => (page.value = 1), { flush: 'sync' })
watch(totalPages, (n) => (page.value = Math.min(n, page.value)))
async function turn(n: number) {
  page.value = n
  await nextTick()
  toolbar.value?.scrollIntoView?.({ block: 'start' })
}
function cancelAdd() {
  channel.value = ''
  adding.value = false
}
function addChannel() {
  query.value = ''
  filter.value = '全部'
  add()
  adding.value = false
  if (totalPages.value > 1) void turn(totalPages.value)
}
</script>
<template>
  <div class="admin-row source-toolbar" ref="toolbar">
    <AppInput class="filter" type="search" v-model.trim="query" :placeholder="'搜索' + groups[group]" />
    <div>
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
    <button
      v-if="group === 'channels'"
      class="quiet"
      @click="adding = !adding"
      :aria-expanded="adding || !!channel"
      :disabled="!!channel || !preview?.currentVersion"
    >
      ＋ 新增频道
    </button>
  </div>
  <form
    v-if="group === 'channels' && (adding || channel)"
    class="admin-row pending-entry"
    @submit.prevent="addChannel"
  >
    <AppInput
      required
      pattern="[A-Za-z0-9_]{1,64}"
      validation-hint="请使用英文、数字或下划线"
      maxlength="64"
      placeholder="频道标识，不带 @"
      aria-label="频道标识"
      v-model.trim="channel"
    />
    <button class="quiet" :disabled="!channel || duplicate">添加到草稿</button>
    <button type="button" class="link" @click="cancelAdd">取消添加</button>
    <span v-if="duplicate">标识已存在</span>
  </form>
  <div class="admin-row source-summary">
    <small>匹配 {{ rows.length }} 项</small>
    <div class="admin-row bulk">
      <button
        v-for="enabled in [true, false]"
        :key="String(enabled)"
        :class="{ danger: !enabled }"
        :disabled="!targetsFor(enabled).length"
        @click="batch(enabled)"
      >
        {{ enabled ? '批量启用' : '批量停用' }}
        <span>{{ targetsFor(enabled).length }}</span>
      </button>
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
  <div v-else class="source-rows">
    <div class="admin-row admin-entry" v-for="row in visible" :key="idOf(row)">
      <div class="grow">
        <strong>{{ nameOf(row) }}</strong>
        <small v-if="nameOf(row) !== idOf(row)">{{ idOf(row) }}</small>
      </div>
      <button class="danger" v-if="group === 'channels' && custom(row)" @click="remove(row)">
        删除
      </button>
      <PluginOptions
        v-if="group === 'plugins' && 'id' in row && ['aipan', 'cyg'].includes(row.id)"
        :plugin="row"
      />
      <label class="switch">
        <AppSwitch
          :aria-label="idOf(row)"
          :disabled="unavailable(row, group) && !row.enabled"
          v-model="row.enabled"
        />
        {{
          unavailable(row, group)
            ? row.enabled
              ? '已跳过'
              : '不可用'
            : row.enabled
              ? '已启用'
              : '已停用'
        }}
      </label>
    </div>
  </div>
  <p v-if="!rows.length">没有匹配的来源</p>
  <div class="admin-row source-pages" v-if="group !== 'panTypes' && totalPages > 1">
    <button class="quiet" :disabled="page === 1" @click="turn(page - 1)">上一页</button>
    <span role="status">{{ page }} / {{ totalPages }} 页</span>
    <button class="quiet" :disabled="page === totalPages" @click="turn(page + 1)">下一页</button>
  </div>
</template>
<style scoped>
.source-summary {
  margin: 6px 0 12px;
  color: var(--muted);
}
.source-toolbar .filter {
  flex: 1 1 220px;
  max-width: 440px;
}
.source-toolbar > div {
  display: flex;
  gap: 4px;
}
.source-toolbar .chip {
  padding-inline: 10px;
}
@media (max-width: 768px) {
  .source-toolbar > div {
    gap: 0;
    justify-content: space-between;
  }
  .source-toolbar .chip {
    padding-inline: 6px;
  }
}
@media (max-width: 480px) {
  .source-toolbar > div {
    order: 3;
    width: 100%;
  }
  .source-toolbar :deep(.app-input.filter) {
    flex: 1 1 120px;
    min-width: 0;
  }
}
.source-toolbar > .quiet {
  font-size: 13px;
}
.pending-entry {
  margin: 8px 0 12px;
}
@media (max-width: 640px) {
  .source-toolbar .filter {
    max-width: none;
  }
  .source-toolbar > .quiet {
    padding: 0 6px;
  }
}
.source-toolbar {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--surface);
  padding: 6px 0;
  gap: 8px;
}
.source-pages {
  padding-top: 10px;
}
.source-toolbar .chip {
  font-size: 13px;
  min-height: 34px;
}
.source-toolbar .filter :deep(.el-input__wrapper) {
  border-radius: 10px;
}
.source-rows :deep(.admin-entry) {
  scroll-margin-block: 105px 170px;
}

.bulk {
  gap: 12px;
}
.bulk button {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--tint);
  color: var(--accent);
  min-height: 40px;
}
.bulk span {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.bulk button:disabled {
  opacity: 1;
  cursor: not-allowed;
  background: var(--weak);
  color: var(--muted);
}
button.danger:not(:disabled) {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
}
</style>
