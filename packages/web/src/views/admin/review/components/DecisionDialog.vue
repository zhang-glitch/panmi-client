<script setup lang="ts">
import ActionButton from '@/components/ActionButton.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { useTemplateRef } from 'vue'
import type { ReviewItem } from '@/api/admin/review'
import type { ToolInput } from '@/api/tools'
import FormDialog from '@/modules/admin/FormDialog.vue'
import ToolFields from '@/modules/tools/ToolFields.vue'
import ToolComparison from './ToolComparison.vue'
import { actions, useDecision, type Decision } from '../composables/useDecision'
const props = defineProps<{ entry: ReviewItem; action: Decision }>()
const emit = defineEmits<{
  close: []
  reload: [message: string, updated?: ToolInput, success?: boolean]
}>()
const fields = useTemplateRef<InstanceType<typeof ToolFields>>('fields')
const { model, requiresReason, dirty, stale, busy, error, urlError, reason, submit } = useDecision(
  props.entry,
  props.action,
  (text, updated) => emit('reload', text, updated, true),
  () => fields.value!.focusInvalid(),
)
const tips = {
  approve: '通过后将在工具库公开。仅普通用户的首次采纳可获得积分。',
  reject: '拒绝原因将通知投稿人。',
  hide: '工具将从公开列表和收藏夹中暂时隐藏。恢复展示后，原收藏会重新出现。',
  show: '恢复已发布版本的展示，原收藏也会重新出现。',
  delete: '删除后将移除全部版本及收藏，已发奖励不追回。',
}
</script>
<template>
  <FormDialog
    :error
    class="decision-dialog"
    :class="{ wide: entry.approved && entry.candidate && action !== 'edit' }"
    v-slot="{ close: cancelDialog }"
    :title="actions[action] + '工具'"
    :dirty
    :busy
    @close="emit('close')"
  >
    <div v-if="action !== 'edit'" class="decision-meta">
      <span>{{ entry.submitterName }} 提交</span>
      <span v-if="entry.revision > 0">版本 {{ entry.revision }}</span>
    </div>
    <form :novalidate="action === 'edit'" @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <template v-if="action === 'edit'">
          <p class="context-note">
            {{
              entry.approved
                ? entry.candidate
                  ? '保存后立即更新已发布版本，保留现有候选稿。'
                  : '保存后将立即更新已发布版本。'
                : '正在编辑候选稿，保存后仍需审核。'
            }}
          </p>
          <ToolFields ref="fields" :model :url-error="urlError" />
        </template>
        <template v-else>
          <ToolComparison :entry />
          <p class="context-note" :class="{ warning: action === 'delete' || action === 'hide' }">
            {{
              action === 'approve' && entry.approved
                ? '通过后替换已发布版本，保留当前展示状态。'
                : tips[action]
            }}
            <template v-if="action === 'reject' && entry.approved">已发布版本将保留。</template>
          </p>
        </template>
        <label v-if="requiresReason">
          <span class="required-label">{{ actions[action] }}原因</span>
          <AppTextarea
            class="record-reason"
            v-model.trim="reason"
            required
            :placeholder="
              action === 'reject' ? '请说明需要修改的内容，方便投稿人重新提交' : '请填写隐藏此工具的原因'
            "
          />
        </label>
        <div v-if="!stale" class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton
            :busy
            class="primary"
            :class="{ destructive: action === 'delete' || action === 'reject' || action === 'hide' }"
            :disabled="(requiresReason && !reason) || (action === 'edit' && !dirty)"
          >
            确认{{ actions[action] }}
          </ActionButton>
        </div>
      </fieldset>
    </form>
    <div v-if="stale" class="dialog-actions">
      <button class="primary" @click="emit('reload', '已刷新列表，请核对最新版本后重新操作')">
        放弃本次输入并刷新列表
      </button>
    </div>
  </FormDialog>
</template>

<style scoped>
.decision-dialog.admin-dialog {
  width: min(560px, 94vw);
  padding: 0 clamp(16px, 4vw, 24px) 16px;
  max-height: 92dvh;
  scroll-padding-block: 76px 84px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.decision-dialog :deep(.admin-row:first-child) {
  position: sticky;
  top: 0;
  z-index: 4;
  padding: 10px 0;
  background: var(--surface);
  border-bottom: var(--edge);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.decision-dialog :deep(.dialog-actions) {
  position: sticky;
  bottom: -16px;
  z-index: 2;
  background: var(--surface);
  border-top: var(--edge);
  padding: 12px 0 16px;
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}
.decision-dialog .destructive {
  background: #b63642;
  color: white;
}
.decision-dialog .dialog-actions .primary {
  min-width: 116px;
}
.decision-dialog fieldset {
  display: grid;
  min-width: 0;
  margin: 0;
  border: 0;
  padding: 0;
  gap: 16px;
}
.decision-dialog fieldset:has(.tool-fields) {
  padding-top: 14px;
}
.decision-dialog .context-note {
  margin: 0;
  background: var(--bg);
  color: var(--secondary);
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.6;
}
.decision-meta {
  margin-block: 12px;
  overflow-wrap: anywhere;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--muted);
  font-size: 13px;
  gap: 8px;
}
.decision-dialog fieldset:has(.tool-fields) .context-note {
  padding: 0;
  background: none;
  color: var(--muted);
  font-size: 13px;
}
.decision-dialog .warning {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
}
.decision-dialog :deep(.suggestions) {
  gap: 4px 6px;
}
.decision-dialog :deep(.suggestions button.chip) {
  font-size: 13px;
}
@media (min-width: 769px) {
  .decision-dialog.wide {
    width: min(820px, 92vw);
  }
}
</style>
