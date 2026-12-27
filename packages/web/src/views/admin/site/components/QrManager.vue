<script setup lang="ts">
import AppSwitch from '@/components/AppSwitch.vue'
import { useConfirm } from '@/components/useConfirm'
import { shallowRef } from 'vue'
import { qrUrl, type QrEntry } from '@/api/admin/site'
import OrderedList from '@/modules/admin/OrderedList.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import QrPreview from '@/modules/site/QrPreview.vue'
import QrEditor from './QrEditor.vue'
import { newCode, types } from '../qr'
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
  <section>
    <div class="admin-row qr-toolbar">
      <p class="hint" tabindex="-1" :aria-invalid="rows.length > 20">
        最多 20 个入口，拖动手柄或选择序号调整顺序；停用后不在门户展示。
      </p>
      <button class="quiet qr-add" :disabled="rows.length >= 20" @click="editing = newCode(rows)">
        ＋ 新增二维码
      </button>
    </div>
    <OrderedList class="qr-list" :items="rows" :identify="(row) => row.id" @change="rows = $event">
      <template #default="{ row }">
        <div class="grow qr-row" :class="{ 'is-off': !row.enabled }">
          <div class="qr-thumb">
            <img v-if="row.imageKey" :src="qrUrl(row.imageKey)" :alt="row.name" loading="lazy" />
            <span v-else>二维码</span>
          </div>
          <div class="record-info qr-info">
            <div class="qr-title">
              <strong>{{ row.name }}</strong>
              <span class="qr-tag">{{ types[row.type] }}</span>
              <span class="record-status" :class="{ done: row.enabled }">
                {{ row.enabled ? '已启用' : '已停用' }}
              </span>
            </div>
            <small>{{ row.shortName }}<template v-if="row.description"> · {{ row.description }}</template></small>
          </div>
          <div class="record-actions qr-actions">
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'启用 ' + row.name" />
            </label>
            <button class="quiet" @click="preview = row">预览</button>
            <button class="quiet" @click="editing = row">编辑</button>
            <button class="quiet danger" @click="remove(row.id)">删除</button>
          </div>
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
.qr-toolbar {
  margin-bottom: 12px;
}
.qr-add.quiet {
  background: var(--button);
  color: white;
  min-height: 38px;
  padding-inline: 15px;
}
.qr-list :deep(.ordered-item) {
  border: var(--edge);
  border-radius: 12px;
  background: var(--weak);
  margin-bottom: 10px;
  padding: 12px 14px;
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
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: var(--surface);
  border: var(--edge);
  overflow: hidden;
  color: var(--muted);
  font-size: 11px;
}
.qr-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.qr-info {
  flex: 1 1 140px;
}
.qr-title {
  display: flex;
  align-items: center;
  gap: 6px 8px;
  flex-wrap: wrap;
}
.qr-title strong {
  font-size: 15px;
  color: var(--ink);
}
.qr-tag {
  font-size: 12px;
  color: var(--accent);
  background: var(--tint);
  border-radius: 6px;
  padding: 2px 7px;
}
.qr-info small {
  color: var(--muted);
  display: block;
  margin-top: 4px;
}
.qr-actions {
  gap: 8px;
}
.qr-actions button {
  min-height: 36px;
  padding-inline: 12px;
}
.is-off .qr-thumb,
.is-off .qr-title strong {
  opacity: 0.65;
}
@media (max-width: 720px) {
  .qr-row {
    flex-wrap: wrap;
  }
  .qr-actions {
    flex-basis: 100%;
    justify-content: flex-end;
    padding-top: 8px;
    border-top: var(--edge);
  }
}
</style>
