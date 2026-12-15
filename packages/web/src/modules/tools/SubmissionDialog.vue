<script setup lang="ts">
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
  () => fields.value?.focusUrl(),
)
const comparison = computed(() => latest.value?.candidate ?? latest.value?.approved)
onMounted(() => modal.value?.showModal())
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="submission-title"
    @cancel="!leave() && $event.preventDefault()"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <h2 id="submission-title">{{ entry ? '编辑投稿' : '提交工具' }}</h2>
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
        <div class="buttonrow">
          <button type="button" @click="leave() && emit('close')">取消</button>
          <button class="primary" :disabled="!!latest">{{ entry ? '提交重审' : '提交审核' }}</button>
        </div>
      </fieldset>
    </form>
  </dialog>
</template>
<style scoped>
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
