<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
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
    :error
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
          <AppInput
            v-model.trim="draft.title"
            placeholder="用一句话概括公告内容"
            maxlength="200"
            required
          />
        </label>
        <label v-show="!preview">
          <span class="required-label">公告正文</span>
          <AppTextarea
            v-model.trim="draft.body"
            :class="{ 'near-limit': draft.body.length >= 3600 }"
            :rows="5"
            show-word-limit
            placeholder="输入公告正文，支持换行"
            maxlength="4000"
            required
          />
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
        <small>
          {{
            draft.published
              ? '发布后所有访客均可查看。'
              : entry?.published
                ? '保存后将从门户下线。'
                : '仅管理员可见。'
          }}
        </small>
        <ActionGroup v-if="!stale" class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <button type="button" class="quiet" :disabled="!valid" @click="preview = !preview">
            {{ preview ? '返回编辑' : '预览' }}
          </button>
          <ActionButton
            :busy
            class="primary"
            :class="{ destructive: entry?.published && !draft.published }"
            :disabled="!valid || !dirty"
          >
            {{ label }}
          </ActionButton>
        </ActionGroup>
      </fieldset>
    </form>
    <ActionGroup v-if="stale" class="dialog-actions">
      <button class="primary destructive" @click="emit('reload', '请核对最新公告')">
        放弃本次输入并刷新公告
      </button>
    </ActionGroup>
  </FormDialog>
</template>
<style scoped>
.notice-preview {
  overflow-wrap: anywhere;
  max-height: 40dvh;
  overflow: auto;
  padding: 16px;
  background: var(--bg);
  border-radius: 12px;
}
.notice-preview p {
  white-space: pre-wrap;
  line-height: 1.8;
  margin-top: 12px;
}
.notice-preview h3 {
  font-size: 17px;
  padding-bottom: 10px;
  border-bottom: var(--edge);
}
fieldset > small {
  margin-top: -8px;
}
</style>
