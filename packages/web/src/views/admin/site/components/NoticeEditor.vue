<script setup lang="ts">
import FormDialog from '@/modules/admin/FormDialog.vue'
import type { AdminNotice } from '@/api/admin/site'
import { useNoticeEditor } from '../composables/useNoticeEditor'
const props = defineProps<{ entry?: AdminNotice }>()
const emit = defineEmits<{ close: []; reload: [text: string] }>()
const { draft, dirty, busy, error, stale, valid, label, submit } = useNoticeEditor(props.entry, (text) =>
  emit('reload', text),
)
</script>
<template>
  <FormDialog :title="entry ? '编辑公告' : '新增公告'" :busy :dirty @close="emit('close')">
    <form @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <label>
          公告标题
          <input v-model.trim="draft.title" maxlength="200" required />
        </label>
        <label>
          公告正文
          <textarea v-model.trim="draft.body" rows="7" maxlength="4000" required />
        </label>
        <label>
          发布状态
          <select v-model="draft.published">
            <option :value="true">公开发布</option>
            <option :value="false">{{ entry?.publishedAt ? '下线' : '暂不发布' }}</option>
          </select>
        </label>
        <p class="hint">公告单独保存，不会提交站点设置。</p>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="!valid || !dirty">{{ label }}</button>
      </fieldset>
    </form>
    <button v-if="stale" class="quiet" @click="emit('reload', '请核对最新公告')">
      放弃本次输入并刷新公告
    </button>
  </FormDialog>
</template>
