<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import IconButton from '@/components/IconButton.vue'
import CreateAction from '@/modules/admin/CreateAction.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { useConfirm } from '@/components/useConfirm'
import { shallowRef } from 'vue'
import { qrUrl, type QrEntry } from '@/api/admin/site'
import OrderedList from '@/modules/admin/OrderedList.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import QrPreview from '@/modules/site/QrPreview.vue'
import QrEditor from './QrEditor.vue'
import { newCode } from '../qr'
const rows = defineModel<QrEntry[]>({ required: true })
const preview = shallowRef<QrEntry>()
const editing = shallowRef<QrEntry>()
function save(row: QrEntry) {
  const index = rows.value.findIndex((item) => item.id === row.id)
  if (index === -1) rows.value.push(row)
  else rows.value[index] = row
  editing.value = undefined
}
async function remove(id: string) {
  if (await ask('从站点草稿中删除该二维码？保存后生效。', '删除二维码'))
    rows.value = rows.value
      .filter((item) => item.id !== id)
      .map((item, i) => ({ ...item, order: i + 1 }))
}
const ask = useConfirm()
</script>
<template>
  <section class="site-list">
    <div class="site-toolbar">
      <p v-if="rows.length >= 20" class="hint" tabindex="-1" :aria-invalid="rows.length > 20">
        最多添加 20 个二维码
      </p>
      <CreateAction class="qr-add" :disabled="rows.length >= 20" @click="editing = newCode(rows)">
        新增二维码
      </CreateAction>
    </div>
    <OrderedList
      v-if="rows.length"
      class="qr-list"
      :class="{ single: rows.length === 1 }"
      :items="rows"
      :identify="(row) => row.id"
      @change="rows = $event"
    >
      <template #default="{ row }">
        <div class="grow qr-row" :class="{ 'is-off': !row.enabled }">
          <button
            class="qr-thumb"
            title="点击预览"
            :disabled="!row.imageKey"
            :aria-label="'预览 ' + row.name"
            @click="preview = row"
          >
            <img v-if="row.imageKey" :src="qrUrl(row.imageKey)" :alt="row.name" loading="lazy" />
            <span v-else>二维码</span>
          </button>
          <div class="record-info qr-info">
            <strong :title="row.name">{{ row.name }}</strong>
            <small :title="row.description">{{ row.description }}</small>
          </div>
          <ActionGroup class="qr-actions">
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'启用 ' + row.name" />
            </label>
            <IconButton
              class="site-action"
              title="编辑二维码"
              :aria-label="'编辑二维码 ' + row.name"
              @click="editing = row"
            >
              <AppIcon name="edit" :size="17" />
              <span class="visually-hidden">编辑</span>
            </IconButton>
            <IconButton
              danger
              class="site-action remove"
              title="删除二维码"
              :aria-label="'删除二维码 ' + row.name"
              @click="remove(row.id)"
            >
              <AppIcon name="trash" :size="17" />
              <span class="visually-hidden">删除</span>
            </IconButton>
          </ActionGroup>
        </div>
      </template>
    </OrderedList>
    <QrEditor v-if="editing" :entry="editing" @close="editing = undefined" @save="save" />
    <FormDialog v-if="preview" title="二维码预览" @close="preview = undefined">
      <QrPreview
        :src="qrUrl(preview.imageKey)"
        :name="preview.name"
        :description="preview.description"
      />
    </FormDialog>
  </section>
</template>
<style scoped>
.qr-list :deep(.ordered-item) {
  border-top: 0;
  padding: 16px 0;
  gap: 12px;
}
.qr-list :deep(.ordered-item + .ordered-item) {
  border-top: var(--edge);
}
.qr-list :deep(.ordered-item:last-child) {
  padding-bottom: 0;
}
.qr-list.single :deep(.ordered-item > :is(.handle, .app-select)) {
  display: none;
}
.qr-list :deep(.ordered-item .handle) {
  color: var(--muted);
}
.qr-list :deep(.ordered-item .handle:hover) {
  color: var(--accent);
}
.qr-list :deep(.ordered-item > .app-select) {
  width: 52px;
}
.qr-list :deep(.ordered-item > .app-select .el-select__wrapper) {
  min-height: 36px;
  border-radius: 9px;
  box-shadow: none;
  background: var(--bg);
  padding: 0 6px;
}
.qr-list :deep(.ordered-item > .app-select .el-select__wrapper.is-focused) {
  box-shadow: inset 0 0 0 1px var(--accent);
}
.qr-list :deep(.ordered-item.dragging) {
  background: var(--tint);
}
.qr-list :deep(.ordered-item.destination) {
  box-shadow: inset 0 2px var(--accent);
}
.qr-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.qr-thumb {
  flex: none;
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  padding: 4px;
  border-radius: 10px;
  background: var(--surface);
  border: var(--edge);
  overflow: hidden;
  color: var(--muted);
  font-size: 11px;
}
.qr-thumb:enabled {
  cursor: zoom-in;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .qr-thumb:enabled {
    transition: transform 0.18s;
  }
  .qr-thumb:enabled:hover {
    transform: scale(1.07);
  }
}
.qr-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  min-height: 0;
  min-width: 0;
}
.qr-info {
  flex: 1 1 140px;
  overflow-wrap: anywhere;
}
.qr-info strong {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  color: var(--ink);
}
.qr-info small {
  font-size: 14px;
  color: var(--secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qr-info small:empty {
  display: none;
}
.qr-actions {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--action-tight-gap);
}
.qr-actions .switch {
  margin: 0 16px 0 0;
}
.is-off .qr-thumb {
  opacity: 0.65;
}
@media (max-width: 720px) {
  .qr-list:not(.single) :deep(.ordered-item) {
    display: grid;
    grid-template-columns: 26px 52px minmax(0, 1fr);
    gap: 10px 4px;
  }
  .qr-list.single :deep(.ordered-item) {
    display: grid;
    grid-template-columns: 60px minmax(0, 1fr);
    gap: 10px 12px;
  }
  .qr-row {
    display: contents;
  }
  .qr-thumb {
    grid-row: 1;
    grid-column: 1/3;
    justify-self: center;
  }
  .qr-info {
    grid-row: 1;
    grid-column: 3;
    padding-left: 8px;
  }
  .qr-list.single .qr-thumb {
    grid-column: 1;
  }
  .qr-list.single .qr-info {
    grid-column: 2;
    padding-left: 0;
  }
  .qr-list:not(.single) :deep(.handle) {
    grid-area: 2/1;
  }
  .qr-list:not(.single) :deep(.app-select) {
    grid-area: 2/2;
  }
  .qr-actions {
    grid-row: 2;
    grid-column: 3;
    justify-content: flex-end;
  }
  .single .qr-actions {
    grid-column: 1/-1;
  }
  .qr-actions .switch {
    margin: 0 8px 0 0;
  }
  .qr-actions > button {
    flex: none;
  }
  .single .qr-actions .switch {
    margin-right: auto;
  }
}
</style>
