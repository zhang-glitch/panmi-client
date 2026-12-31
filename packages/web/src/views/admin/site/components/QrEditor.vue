<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppFilePicker from '@/components/AppFilePicker.vue'
import type { QrEntry } from '@/api/admin/site'
import AppIcon from '@/components/AppIcon.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useQrEditor } from '../composables/useQrEditor'
const props = defineProps<{ entry: QrEntry }>()
const emit = defineEmits<{ save: [row: QrEntry]; close: [] }>()
const { draft, pending, src, busy, checking, dirty, error, valid, clear, select, submit } = useQrEditor(
  props.entry,
  (row) => emit('save', row),
)
</script>
<template>
  <FormDialog
    v-slot="{ close: cancelDialog }"
    class="qr-dialog"
    :title="entry.imageKey ? '编辑二维码' : '新增二维码'"
    :busy
    :error
    :dirty
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <div class="upload-row">
          <AppFilePicker accept="image/png,image/jpeg,image/webp" :disabled="busy" @select="select">
            <span class="visually-hidden">{{ src ? '替换二维码图片' : '上传二维码图片' }}</span>
            <span class="image" :class="{ filled: src }" aria-hidden="true">
              <BrandLoading v-if="checking" compact>校验图片</BrandLoading>
              <template v-else-if="src">
                <img :src :alt="draft.name || '二维码预览'" />
                <span class="replace"><AppIcon name="edit" :size="20" /></span>
              </template>
              <AppIcon v-else name="upload" :size="27" />
            </span>
          </AppFilePicker>
          <div class="image-info">
            <template v-if="src">
              <strong :title="draft.name">{{ draft.name || '二维码预览' }}</strong>
              <span v-if="draft.description" class="caption" :title="draft.description">
                {{ draft.description }}
              </span>
              <span v-else>点击图片可更换</span>
            </template>
            <template v-else>
              <strong>上传二维码</strong>
              <span>PNG、JPEG 或 WebP，最大 2 MiB</span>
              <span>宽高均为 256–2048 像素</span>
            </template>
            <button v-if="pending && entry.imageKey" type="button" class="link restore" @click="clear">
              恢复原图
            </button>
          </div>
        </div>
        <label>
          <span class="required-label">名称</span>
          <AppInput v-model.trim="draft.name" placeholder="例如 盘觅公众号" maxlength="20" required />
        </label>
        <label>
          <span>
            说明
            <span class="optional">（选填）</span>
          </span>
          <AppInput v-model.trim="draft.description" placeholder="例如 扫码加入交流群" maxlength="50" />
        </label>
        <ActionGroup class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton :busy="busy && !checking" class="primary" :disabled="!dirty || !valid">
            应用到草稿
          </ActionButton>
        </ActionGroup>
      </fieldset>
    </form>
  </FormDialog>
</template>
<style scoped>
.admin-dialog.qr-dialog {
  width: min(472px, 94vw);
}
.optional {
  color: var(--muted);
  font-weight: 400;
  font-size: 13px;
}
.upload-row {
  --size: 84px;
  display: grid;
  grid-template-columns: var(--size) minmax(0, 1fr);
  gap: 18px;
  position: relative;
  align-items: center;
  padding: 16px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--tint) 45%, var(--surface));
}
.image-info {
  display: grid;
  gap: 3px;
  min-width: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.image-info strong {
  font-size: 15px;
  line-height: 22px;
  color: var(--ink);
  margin-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.caption {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.image-info .restore {
  z-index: 1;
  position: relative;
  justify-self: start;
  min-height: 28px;
  font-size: 13px;
}
.upload-row :deep(.el-upload) {
  display: flex;
  border-radius: 12px;
}
.upload-row :deep(.el-upload::after) {
  position: absolute;
  inset: 0;
  content: '';
  border-radius: 14px;
}
.upload-row :deep(.el-upload:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.image {
  position: relative;
  width: var(--size);
  height: var(--size);
  display: grid;
  place-items: center;
  border-radius: 12px;
  border: 1px dashed color-mix(in srgb, var(--accent) 50%, transparent);
  background: var(--surface);
  color: var(--accent);
}
.image.filled {
  padding: 5px;
  background: white;
  border: var(--edge);
}
.image img {
  display: block;
  width: calc(var(--size) - 12px);
  height: calc(var(--size) - 12px);
  object-fit: contain;
}
.replace {
  display: grid;
  place-items: center;
  position: absolute;
  inset: auto -5px -5px auto;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  background: var(--button);
  color: white;
  box-shadow: 0 0 0 2px var(--surface);
}
@media (hover: hover) and (pointer: fine) {
  .replace {
    inset: -1px;
    width: auto;
    height: auto;
    border-radius: inherit;
    background: #0c244792;
    opacity: 0;
    box-shadow: none;
  }
  .upload-row :deep(.el-upload:is(:hover, :focus-visible)) .replace {
    opacity: 1;
  }
  .upload-row :deep(.el-upload:hover) .image:not(.filled) {
    border-color: var(--accent);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .image,
  .replace {
    transition:
      opacity 0.16s,
      border-color 0.16s;
  }
}
@media (max-width: 440px) {
  .upload-row {
    --size: 72px;
    padding: 12px;
    gap: 12px;
  }
  .image-info {
    font-size: 12px;
  }
}
</style>
