<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { computed, useTemplateRef } from 'vue'
import ToolIcon from '@/modules/tools/ToolIcon.vue'
import type { ReviewItem } from '@/api/admin/review'
import type { ToolInput } from '@/api/tools'
import FormDialog from '@/modules/admin/FormDialog.vue'
import ToolFields from '@/modules/tools/ToolFields.vue'
import ToolComparison from './ToolComparison.vue'
import { actions, useDecision, type Decision } from '../composables/useDecision'
const props = defineProps<{ entry: ReviewItem; action: Decision }>()
const reviewing = computed(() => props.action === 'approve' || props.action === 'reject')
const target = computed(() => props.entry.approved ?? props.entry.candidate)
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
const title = computed(() => {
  if (props.action === 'edit' && props.entry.candidate)
    return props.entry.approved ? '编辑工具 · 已发布版' : '编辑候选稿'
  if (props.action === 'show') return '恢复展示'
  return actions[props.action] + '工具'
})
</script>
<template>
  <FormDialog
    :error
    class="decision-dialog"
    :class="{
      wide: reviewing && entry.approved && entry.candidate,
      compact: !reviewing && action !== 'edit',
    }"
    v-slot="{ close: cancelDialog }"
    :title
    :dirty
    :busy
    @close="emit('close')"
  >
    <div v-if="reviewing" class="decision-meta">
      <span>{{ entry.submitterName }} 提交</span>
      <span v-if="entry.revision > 0">版本 {{ entry.revision }}</span>
    </div>
    <form :novalidate="action === 'edit'" @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <ToolFields v-if="action === 'edit'" ref="fields" :model :url-error="urlError" />
        <template v-else>
          <ToolComparison v-if="reviewing" :entry />
          <div v-else-if="target" class="decision-target">
            <ToolIcon :tool="target" />
            <div>
              <strong>{{ target.name }}</strong>
              <span class="target-url" :title="target.url">{{ target.url }}</span>
              <span v-if="action === 'delete' && entry.approved && entry.candidate">
                同时删除候选稿「{{ entry.candidate.name }}」
              </span>
            </div>
          </div>
          <p v-else>稿件内容不可用</p>
          <p v-if="action === 'delete'" class="context-note">将移除全部版本及收藏，无法撤销。</p>
          <p v-else-if="action === 'approve' && entry.approved" class="context-note">
            将替换已发布版本，保留当前展示状态。
          </p>
          <p v-else-if="action === 'reject' && entry.approved" class="context-note">
            已发布版本将保留。
          </p>
        </template>
        <label v-if="requiresReason" class="reason-field">
          <span class="required-label">{{ actions[action] }}原因</span>
          <AppTextarea
            class="record-reason"
            v-model.trim="reason"
            required
            :placeholder="action === 'reject' ? '需要修改的内容' : '例如，工具链接已失效'"
          />
        </label>
        <ActionGroup v-if="!stale" class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton
            :busy
            class="primary"
            :class="{ destructive: action === 'hide' || action === 'delete' || action === 'reject' }"
            :disabled="(requiresReason && !reason) || (action === 'edit' && !dirty)"
          >
            {{ action === 'edit' ? '保存修改' : '确认' + actions[action] }}
          </ActionButton>
        </ActionGroup>
      </fieldset>
    </form>
    <ActionGroup v-if="stale" class="dialog-actions">
      <button
        class="primary destructive"
        @click="emit('reload', '已刷新列表，请核对最新版本后重新操作')"
      >
        放弃本次输入并刷新列表
      </button>
    </ActionGroup>
  </FormDialog>
</template>

<style scoped>
dialog.decision-dialog.admin-dialog {
  width: min(560px, 94vw);
  padding: 0 clamp(16px, 4vw, 24px);
  top: var(--form-top, 0px);
  bottom: var(--form-bottom, 0px);
  max-height: min(92dvh, calc(var(--form-height, 100dvh) - 8px));
  scroll-padding-block: 76px 84px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
dialog.decision-dialog.admin-dialog.compact {
  width: min(420px, 92vw);
}
.decision-dialog :deep(.admin-row:first-child) {
  position: sticky;
  top: 0;
  z-index: 4;
  padding: 14px 0 12px;
  border-bottom: 0;
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.decision-dialog :deep(.admin-row h2) {
  font-size: 18px;
}
.decision-dialog :deep(.admin-row .plain) {
  margin-right: -8px;
  color: var(--muted);
}
dialog.decision-dialog.admin-dialog > form {
  margin: 0;
}
dialog.decision-dialog.admin-dialog .dialog-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  background: var(--surface);
  border-top: 0;
  padding: 6px 0 20px;
  display: flex;
  gap: var(--action-gap);
  justify-content: flex-end;
}
.decision-dialog .dialog-actions .quiet {
  background: transparent;
  color: var(--secondary);
  font-weight: 500;
}
@media (hover: hover) and (pointer: fine) {
  .decision-dialog .dialog-actions .quiet:enabled:hover {
    background: var(--weak);
  }
}
.decision-dialog .destructive:enabled {
  background: var(--action-danger-fill);
  color: white;
}
.decision-dialog .dialog-actions .primary {
  min-width: 96px;
}
.decision-dialog fieldset {
  display: grid;
  min-width: 0;
  margin: 0;
  border: 0;
  padding: 0;
  gap: 16px;
}
.decision-target {
  display: flex;
  align-items: center;
  gap: 12px;
  overflow-wrap: anywhere;
}
.decision-target strong {
  font-size: 16px;
  line-height: 1.5;
}
.decision-target .target-url {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.decision-target > div {
  min-width: 0;
}
.decision-target > div > span {
  display: block;
  font-size: 13px;
  margin-top: 3px;
  color: var(--muted);
}
.decision-dialog .reason-field {
  display: grid;
  gap: 7px;
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}
.reason-field :deep(.el-textarea__inner) {
  font-weight: 400;
  padding: 10px 12px;
  line-height: 1.6;
}
.decision-dialog .context-note {
  text-wrap: pretty;
  margin: 0;
  background: none;
  color: var(--secondary);
  padding: 0;
  font-size: 14px;
  line-height: 1.6;
}
.decision-meta {
  margin: 0 0 12px;
  overflow-wrap: anywhere;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--muted);
  font-size: 13px;
  gap: 8px;
}
@media (min-width: 769px) {
  dialog.decision-dialog.admin-dialog.wide {
    width: min(820px, 92vw);
  }
}
</style>
