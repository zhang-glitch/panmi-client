<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import { openEditor } from '@/components/formViewport'
import AppIcon from '@/components/AppIcon.vue'
import ActionButton from '@/components/ActionButton.vue'
import { onBeforeUnmount, onMounted, ref, computed, useTemplateRef } from 'vue'
import type { Submission } from '@/api/tools'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import ToolFields from './ToolFields.vue'
import { useSubmission } from './useSubmission'
const props = defineProps<{ entry?: Submission }>()
const emit = defineEmits<{ close: []; saved: [result: Submission] }>()
const site = useSiteStore()
const session = useSessionStore()
const title = computed(() => {
  if (!props.entry) return session.isAdmin ? '发布工具' : '提交工具'
  return session.isAdmin && props.entry.approved && props.entry.candidate
    ? '编辑投稿 · 已发布版'
    : '编辑投稿'
})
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
// 父组件用 v-if 卸载编辑器前先关闭原生弹窗，让浏览器将焦点还给触发按钮。
onBeforeUnmount(() => modal.value?.close())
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
        <h2 id="submission-title">{{ title }}</h2>
        <button type="button" class="plain" aria-label="关闭" :disabled="busy" @click="cancel">
          <AppIcon name="close" :size="20" />
        </button>
      </div>
      <fieldset :disabled="busy">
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
        <ActionGroup class="buttonrow">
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
        </ActionGroup>
      </footer>
    </form>
  </dialog>
</template>
<style scoped>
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
.tool-editor footer .buttonrow {
  border-top: 0;
  padding-top: 6px;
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
    min-width: 0;
    text-wrap: balance;
  }
  .tool-editor form .buttonrow {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--action-gap);
  }
  .tool-editor form .buttonrow:has(.bonus) {
    grid-template-columns: minmax(0, 1fr) repeat(2, clamp(82px, 24vw, 104px));
  }
  .tool-editor form .buttonrow > button {
    width: 100%;
    min-width: 0;
    padding-inline: 6px;
  }
}
@media (max-width: 350px) {
  .bonus svg {
    display: none;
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
