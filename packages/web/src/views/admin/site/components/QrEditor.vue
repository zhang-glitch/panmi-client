<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppFilePicker from '@/components/AppFilePicker.vue'
import AppSelect from '@/components/AppSelect.vue'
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
  <FormDialog
    v-slot="{ close: cancelDialog }"
    :title="entry.imageKey ? '编辑二维码' : '新增二维码'"
    :busy
    :dirty
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label>
          类型
          <AppSelect v-model="draft.type" aria-label="二维码类型" :options="types" />
        </label>
        <div class="labels">
          <label>
            <span class="required-label">名称</span>
            <AppInput v-model.trim="draft.name" maxlength="20" required />
          </label>
          <GuidedField topic="site" label="短名" term="二维码名称与短名" required v-slot="{ id }">
            <AppInput :id v-model.trim="draft.shortName" maxlength="4" required />
          </GuidedField>
        </div>
        <label>
          说明
          <AppInput v-model.trim="draft.description" maxlength="50" />
        </label>
        <AppFilePicker accept="image/png,image/jpeg,image/webp" :disabled="busy" @select="select">
          <BrandLoading v-if="busy && !pending" compact>校验图片</BrandLoading>
          <template v-else>{{ entry.imageKey ? '替换图片' : '选择图片' }}</template>
        </AppFilePicker>
        <small>PNG、JPEG 或 WebP，最多 2 MiB，宽高各 256–2048 像素。</small>
        <QrPreview v-if="src" :src :name="draft.name" :description="draft.description" />
        <button v-if="pending" type="button" @click="clear">取消选图</button>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton :busy="busy && !!pending" class="primary" :disabled="!dirty || !valid">
            应用到草稿
          </ActionButton>
        </div>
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
.labels > label,
.labels > :deep(.guided-field) {
  margin-block: 4px;
  align-items: center;
  grid-template-rows: 28px auto;
  row-gap: 7px;
}
</style>
