<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import ActionButton from '@/components/ActionButton.vue'
import { ref } from 'vue'
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import type { AdminNotice } from '@/api/admin/site'
import { useNoticeEditor } from '../composables/useNoticeEditor'
const preview = ref(false)
const props = defineProps<{ entry?: AdminNotice }>()
const emit = defineEmits<{ close: []; reload: [text: string] }>()
const { draft, dirty, busy, error, stale, valid, label, submit } = useNoticeEditor(props.entry, (text) =>
  emit('reload', text),
)
</script>
<template>
  <FormDialog
    v-slot="{ close: cancelDialog }"
    :title="entry ? '编辑公告' : '新增公告'"
    :busy
    :dirty
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <article v-if="preview" class="notice-preview">
          <h3>{{ draft.title }}</h3>
          <p>{{ draft.body }}</p>
        </article>
        <label v-show="!preview">
          <span class="required-label">公告标题</span>
          <AppInput v-model.trim="draft.title" maxlength="200" required />
        </label>
        <label v-show="!preview">
          <span class="required-label">公告正文</span>
          <AppTextarea v-model.trim="draft.body" :rows="7" maxlength="4000" required />
        </label>
        <GuidedField topic="site" label="发布状态" term="公告管理" v-slot="{ id }">
          <AppSelect
            :id
            v-model="draft.published"
            aria-label="发布状态"
            :options="[
              { value: true, label: '公开发布' },
              { value: false, label: entry?.publishedAt ? '下线' : '暂不发布' },
            ]"
          />
        </GuidedField>
        <p class="hint">公告单独保存，不会提交站点设置。</p>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <button type="button" :disabled="!valid" @click="preview = !preview">
            {{ preview ? '返回编辑' : '预览' }}
          </button>
          <ActionButton :busy class="primary" :disabled="!valid || !dirty">{{ label }}</ActionButton>
        </div>
      </fieldset>
    </form>
    <button v-if="stale" class="quiet" @click="emit('reload', '请核对最新公告')">
      放弃本次输入并刷新公告
    </button>
  </FormDialog>
</template>
<style scoped>
.notice-preview {
  overflow-wrap: anywhere;
  max-height: 40dvh;
  overflow: auto;
  padding: 16px;
  background: var(--surface);
  border-radius: 12px;
}
.notice-preview p {
  white-space: pre-wrap;
  line-height: 1.8;
  margin-top: 12px;
}
</style>
