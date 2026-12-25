<script setup lang="ts">
import ActionButton from '@/components/ActionButton.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { useTemplateRef } from 'vue'
import type { ReviewItem } from '@/api/admin/review'
import FormDialog from '@/modules/admin/FormDialog.vue'
import ToolFields from '@/modules/tools/ToolFields.vue'
import ToolComparison from './ToolComparison.vue'
import { actions, useDecision, type Decision } from '../composables/useDecision'
const props = defineProps<{ entry: ReviewItem; action: Decision }>()
const emit = defineEmits<{ close: []; reload: [message: string] }>()
const fields = useTemplateRef<InstanceType<typeof ToolFields>>('fields')
const { model, requiresReason, dirty, stale, busy, error, urlError, reason, submit } = useDecision(
  props.entry,
  props.action,
  (text) => emit('reload', text),
  () => fields.value!.focusInvalid(),
)
const tips = {
  approve: '通过后将在工具库公开。仅普通用户的首次采纳可获得积分。',
  reject: '拒绝原因将通知投稿人。',
  hide: '隐藏后立即从工具库移除，并清除用户收藏。',
  show: '恢复已发布版本的展示，不恢复已清除的收藏。',
  delete: '删除后将移除全部版本及收藏，已发奖励不追回。',
}
</script>
<template>
  <FormDialog
    class="decision-dialog"
    :class="{ wide: entry.approved && entry.candidate && action !== 'edit' }"
    v-slot="{ close: cancelDialog }"
    :title="actions[action] + '工具'"
    :dirty
    :busy
    @close="emit('close')"
  >
    <div class="decision-meta">
      <span>{{ entry.submitterName }} 提交</span>
      <span v-if="entry.revision > 0">版本 {{ entry.revision }}</span>
    </div>
    <form :novalidate="action === 'edit'" @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <template v-if="action === 'edit'">
          <p class="context-note">
            {{
              entry.approved
                ? '正在编辑已发布版本，保存后直接生效，保留现有候选稿。'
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
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton
            :busy
            class="primary"
            :class="{ destructive: action === 'delete' || action === 'reject' || action === 'hide' }"
            :disabled="requiresReason && !reason"
          >
            确认{{ actions[action] }}
          </ActionButton>
        </div>
      </fieldset>
    </form>
    <button v-if="stale" class="quiet" @click="emit('reload', '已刷新列表，请核对最新版本后重新操作')">
      放弃本次输入并刷新列表
    </button>
  </FormDialog>
</template>

<style scoped>
.decision-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--muted);
  font-size: 13px;
  gap: 8px;
}
.warning {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
}
.decision-dialog fieldset {
  gap: 10px;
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
