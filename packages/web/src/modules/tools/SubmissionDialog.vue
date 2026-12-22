<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import ActionButton from '@/components/ActionButton.vue'
import { onMounted, ref, computed, useTemplateRef } from 'vue'
import type { Submission } from '@/api/tools'
import { useSiteStore } from '@/stores/site'
import ToolFields from './ToolFields.vue'
import { useSubmission } from './useSubmission'
const props = defineProps<{ entry?: Submission }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const site = useSiteStore()
const modal = ref<HTMLDialogElement>()
const fields = useTemplateRef<InstanceType<typeof ToolFields>>('fields')
const { model, busy, error, urlError, leave, submit, latest, acceptVersion } = useSubmission(
  props.entry,
  () => emit('saved'),
  () => fields.value?.focusInvalid(),
)
const comparison = computed(() => latest.value?.candidate ?? latest.value?.approved)
onMounted(() => modal.value?.showModal())
async function cancel() {
  if (await leave()) emit('close')
}
</script>
<template>
  <dialog
    class="tool-editor"
    ref="modal"
    aria-labelledby="submission-title"
    @cancel.prevent="cancel"
    @close="emit('close')"
  >
    <form novalidate @submit.prevent="submit">
      <div class="editor-heading">
        <h2 id="submission-title">{{ entry ? '编辑投稿' : '提交工具' }}</h2>
        <button type="button" class="plain" aria-label="关闭" :disabled="busy" @click="cancel">
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <fieldset :disabled="busy">
        <ToolFields ref="fields" :model :url-error="urlError" />
        <small v-if="!entry && site.config?.points">
          首次采纳 +{{ site.config.points.toolApproved }} 积分
        </small>
        <p v-if="error" role="alert">{{ error }}</p>
        <section v-if="comparison">
          <p>
            最新版本 · {{ comparison.name }} · {{ comparison.category }} ·
            {{ comparison.tags.join('，') }}
          </p>
          <p>{{ comparison.url }}</p>
          <p>{{ comparison.description }}</p>
          <button type="button" class="quiet" @click="acceptVersion">
            保留我的修改，按最新版本重审
          </button>
        </section>
      </fieldset>
      <div class="buttonrow">
        <button type="button" :disabled="busy" @click="cancel">取消</button>
        <ActionButton type="submit" class="primary" :busy="busy" :disabled="!!latest">
          {{ entry ? '提交重审' : '提交审核' }}
        </ActionButton>
      </div>
    </form>
  </dialog>
</template>
<style scoped>
.tool-editor {
  padding: 0;
  overflow: hidden;
  width: min(480px, 94vw);
  max-height: 92dvh;
}
.tool-editor form {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  max-height: 92dvh;
}
.editor-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  border-bottom: var(--edge);
}
.editor-heading .plain {
  margin-right: -8px;
}
.tool-editor fieldset {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 20px 14px;
  scroll-padding-block: 12px;
}
.tool-editor .buttonrow {
  margin: 0;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  background: var(--surface);
}

section {
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--error);
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
</style>
