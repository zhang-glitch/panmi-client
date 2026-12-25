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
    <div class="admin-row">
      <p class="hint" tabindex="-1" :aria-invalid="rows.length > 20">
        最多 20 个入口，拖动手柄或选择序号调整顺序。
      </p>
      <button class="quiet" :disabled="rows.length >= 20" @click="editing = newCode(rows)">
        ＋ 新增二维码
      </button>
    </div>
    <OrderedList :items="rows" :identify="(row) => row.id" @change="rows = $event">
      <template #default="{ row }">
        <div class="grow admin-row">
          <div class="record-info">
            <strong>{{ row.name }}</strong>
            <small>{{ row.shortName }} · {{ types[row.type] }}</small>
          </div>
          <div class="record-actions">
            <button @click="preview = row">预览</button>
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'启用 ' + row.name" />
            </label>
            <button @click="editing = row">编辑</button>
            <button class="danger" @click="remove(row.id)">删除</button>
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
.record-info {
  flex: 1 1 140px;
  min-width: 0;
}
.record-actions {
  gap: 10px;
}
</style>
