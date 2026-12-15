<script setup lang="ts">
import type { QrEntry } from '@/api/admin/site'
import QrPreview from '@/modules/site/QrPreview.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { types } from '../qr'
import { useQrEditor } from '../composables/useQrEditor'
const props = defineProps<{ entry: QrEntry }>()
const emit = defineEmits<{ save: [row: QrEntry]; close: [] }>()
const { draft, pending, src, busy, dirty, error, valid, clear, select, submit } = useQrEditor(
  props.entry,
  (row) => emit('save', row),
)
</script>
<template>
  <FormDialog :title="entry.imageKey ? '编辑二维码' : '新增二维码'" :busy :dirty @close="emit('close')">
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label>
          类型
          <select v-model="draft.type">
            <option v-for="(name, key) in types" :value="key" :key="key">{{ name }}</option>
          </select>
        </label>
        <div class="labels">
          <label>
            名称
            <input v-model.trim="draft.name" maxlength="20" required />
          </label>
          <label>
            短名
            <input v-model.trim="draft.shortName" maxlength="4" required />
          </label>
        </div>
        <label>
          说明
          <input v-model.trim="draft.description" maxlength="50" />
        </label>
        <label>
          {{ entry.imageKey ? '替换图片' : '选择图片' }}
          <input type="file" accept="image/png,image/jpeg,image/webp" @change="select" />
        </label>
        <small>PNG、JPEG 或 WebP，最多 2 MiB，宽高各 256–2048 像素。</small>
        <QrPreview v-if="src" :src :name="draft.name" :description="draft.description" />
        <button v-if="pending" type="button" @click="clear">取消选图</button>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="!dirty || !valid">
          {{ busy ? '处理中…' : '应用到草稿' }}
        </button>
      </fieldset>
    </form>
  </FormDialog>
</template>
<style scoped>
.labels {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 12px;
}
</style>
