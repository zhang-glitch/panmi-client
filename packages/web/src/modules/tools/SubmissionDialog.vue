<script setup lang="ts">
import { openEditor } from '@/components/formViewport'
import AppIcon from '@/components/AppIcon.vue'
import ActionButton from '@/components/ActionButton.vue'
import { onMounted, ref, computed, useTemplateRef } from 'vue'
import type { Submission } from '@/api/tools'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import ToolFields from './ToolFields.vue'
import { useSubmission } from './useSubmission'
const props = defineProps<{ entry?: Submission }>()
const emit = defineEmits<{ close: []; saved: [result: Submission] }>()
const site = useSiteStore()
const session = useSessionStore()
const modal = ref<HTMLDialogElement>()
const fields = useTemplateRef<InstanceType<typeof ToolFields>>('fields')
const { model, busy, error, urlError, leave, submit, latest, acceptVersion } = useSubmission(
  props.entry,
  (result) => emit('saved', result),
  () => fields.value?.focusInvalid(),
)
const comparison = computed(() =>
  session.isAdmin && latest.value?.approved
    ? latest.value.approved
    : (latest.value?.candidate ?? latest.value?.approved),
)
onMounted(() => openEditor(modal.value!))
async function cancel() {
  if (await leave()) emit('close')
}
</script>
<template>
  <dialog
    class="tool-editor entry-dialog"
    ref="modal"
    aria-labelledby="submission-title"
    @cancel.prevent="cancel"
    @close="emit('close')"
  >
    <form novalidate @submit.prevent="submit">
      <div class="dialoghead">
        <h2 id="submission-title">
          {{ entry ? '编辑投稿' : session.isAdmin ? '发布工具' : '提交工具' }}
        </h2>
        <button type="button" class="plain" aria-label="关闭" :disabled="busy" @click="cancel">
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <fieldset :disabled="busy">
        <p v-if="entry?.approved" class="revision-hint">
          {{
            session.isAdmin
              ? '管理员编辑已发布版本，保存后直接生效，保留候选稿。'
              : '修改后需要重新审核，审核期间原版本的展示状态保持不变。'
          }}
        </p>
        <ToolFields ref="fields" :model :url-error="urlError" />
        <section v-if="comparison">
          <p>
            最新版本 · {{ comparison.name }} · {{ comparison.category }} ·
            {{ comparison.tags.join('，') }}
          </p>
          <p>{{ comparison.url }}</p>
          <p>{{ comparison.description }}</p>
          <button type="button" class="quiet" @click="acceptVersion">
            {{ session.isAdmin ? '保留我的修改，基于最新版本编辑' : '保留我的修改，按最新版本重审' }}
          </button>
        </section>
      </fieldset>
      <footer>
        <p v-if="error" role="alert">
          <AppIcon name="info" :size="16" />
          {{ error }}
        </p>
        <div class="buttonrow">
          <small v-if="!entry && !session.isAdmin && site.config?.points?.toolApproved" class="bonus">
            <AppIcon name="points" :size="16" />
            首次采纳 +{{ site.config.points.toolApproved }} 积分
          </small>
          <button type="button" :disabled="busy" @click="cancel">取消</button>
          <ActionButton
            type="submit"
            class="primary"
            busy-text="提交中"
            :busy="busy"
            :disabled="!!latest || !!urlError"
          >
            {{
              entry
                ? session.isAdmin
                  ? '保存修改'
                  : '提交重审'
                : session.isAdmin
                  ? '直接发布'
                  : '提交审核'
            }}
          </ActionButton>
        </div>
      </footer>
    </form>
  </dialog>
</template>
<style scoped>
.revision-hint {
  color: var(--secondary);
  font-size: 13px;
  margin-bottom: 12px;
}
.tool-editor {
  width: min(560px, 94vw);
}
.tool-editor fieldset {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px var(--form-pad) 18px;
  scroll-padding-block: 14px;
  scrollbar-width: thin;
}
.bonus {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-right: auto;
  color: var(--muted);
  font-size: 13px;
}
footer {
  border-top: var(--edge);
}
.tool-editor footer .buttonrow {
  border-top: 0;
}
footer [role='alert'] {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px var(--form-pad);
  margin: 0;
  font-size: 14px;
  background: color-mix(in srgb, var(--error) 7%, var(--surface));
  max-height: min(20dvh, 5.5em);
  overflow: auto;
  overflow-wrap: anywhere;
}
footer [role='alert'] svg {
  flex: none;
}
@media (max-width: 720px) {
  dialog.tool-editor {
    width: 100%;
    max-width: 100%;
    margin: auto 0 0;
    border: 0;
    border-radius: 22px 22px 0 0;
    --editor-height: min(96dvh, calc(var(--form-height, 100dvh) - 6px));
    max-height: var(--editor-height);
  }
  .tool-editor form {
    max-height: var(--editor-height);
  }
  .bonus {
    font-size: 12px;
    gap: 3px;
    flex: 1;
    min-width: 86px;
  }
  .tool-editor form .buttonrow .primary {
    min-width: 82px;
  }
  .tool-editor form .buttonrow > button {
    padding-inline: 14px;
  }
}
@media (max-width: 350px) {
  .bonus svg {
    display: none;
  }
  .tool-editor form .buttonrow > button {
    padding-inline: 10px;
  }
}
section {
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--error);
}
fieldset {
  border: 0;
  margin: 0;
  min-width: 0;
}
</style>
