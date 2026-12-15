<script setup lang="ts">
import { nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSiteStore } from '@/stores/site'
import { createSubmission, editSubmission, type Submission } from '@/api/account'
import { errorMessage } from '@/api/http'

const props = defineProps<{ entry?: Submission }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const site = useSiteStore()
const modal = ref<HTMLDialogElement>()
const urlInput = ref<HTMLInputElement>()
const busy = ref(false)
const error = ref('')
// 只编辑候选副本。已批准的版本在重审期间继续保留。
const source = props.entry?.candidate ?? props.entry?.approved
const draft = reactive({
  name: source?.name ?? '',
  url: source?.url ?? '',
  category: source?.category ?? '',
  description: source?.description ?? '',
  tags: source?.tags.join('，') ?? '',
})
let key = crypto.randomUUID()
watch(draft, () => {
  key = crypto.randomUUID()
})
onMounted(() => modal.value?.showModal())

async function submit() {
  if (busy.value || !draft.name || !draft.url || !draft.category || !draft.description) return
  busy.value = true
  error.value = ''
  const body = {
    ...draft,
    tags: [
      ...new Set(
        draft.tags
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ],
  }
  try {
    if (props.entry) await editSubmission(props.entry, body)
    else await createSubmission(body, key)
    emit('saved')
  } catch (e) {
    if (e instanceof ApiError && e.code === 'TOOL_DUPLICATE') {
      error.value = e.fields?.url || e.message
      busy.value = false
      await nextTick()
      urlInput.value?.focus()
    } else error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="submission-title"
    @cancel="busy && $event.preventDefault()"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <h2 id="submission-title">{{ entry ? '编辑投稿' : '提交工具' }}</h2>
      <fieldset :disabled="busy">
        <label>
          工具名称
          <input required maxlength="48" v-model.trim="draft.name" />
        </label>
        <label>
          工具网址
          <input
            type="url"
            ref="urlInput"
            required
            maxlength="2048"
            placeholder="https://"
            v-model.trim="draft.url"
          />
        </label>
        <p role="alert" v-if="error">{{ error }}</p>
        <label>
          分类
          <select required v-model="draft.category">
            <option value="" disabled>选择分类</option>
            <option v-for="item in site.config?.tools.categories" :key="item.code" :value="item.code">
              {{ item.label }}
            </option>
          </select>
        </label>
        <label>
          简介
          <textarea required maxlength="160" v-model.trim="draft.description" />
        </label>
        <label>
          标签
          <input placeholder="多个标签用逗号分隔" v-model="draft.tags" />
        </label>
        <div class="buttonrow">
          <button type="button" @click="emit('close')">取消</button>
          <button class="primary">{{ entry ? '提交重审' : '提交审核' }}</button>
        </div>
      </fieldset>
    </form>
  </dialog>
</template>
<style scoped>
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
</style>
