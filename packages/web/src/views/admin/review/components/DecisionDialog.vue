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
  approve: '首次通过后公开。重审通过会替换已发布版本并保留原展示状态，奖励由服务端核算。',
  reject: '拒绝候选稿，保留已发布内容。原因将通知投稿人。',
  hide: '隐藏后立即从工具库移除，并清除用户收藏。',
  show: '恢复已发布版本的展示，不恢复已清除的收藏。',
  delete: '删除后将移除全部版本及收藏，已发奖励不追回。',
}
</script>
<template>
  <FormDialog
    v-slot="{ close: cancelDialog }"
    :title="actions[action] + '工具'"
    :dirty
    :busy
    @close="emit('close')"
  >
    <p>{{ entry.submitterName }} 提交 · 版本 {{ entry.revision }}</p>
    <form :novalidate="action === 'edit'" @submit.prevent="submit">
      <fieldset :disabled="busy || stale">
        <template v-if="action === 'edit'">
          <p>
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
          <p>{{ tips[action] }}</p>
        </template>
        <label v-if="requiresReason">
          {{ actions[action] }}原因
          <AppTextarea class="record-reason" v-model.trim="reason" required />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton :busy class="primary" :disabled="requiresReason && !reason">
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
