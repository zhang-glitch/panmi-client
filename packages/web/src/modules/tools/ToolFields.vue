<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import { computed, nextTick, useTemplateRef } from 'vue'
import { useSiteStore } from '@/stores/site'
import type { useToolDraft } from './useToolDraft'
const { model, urlError } = defineProps<{ model: ReturnType<typeof useToolDraft>; urlError: string }>()
const { draft, tags, toggle, submitted, issues } = model
const errors = computed(() => (submitted.value ? issues.value : undefined))
const nameLabel = useTemplateRef<HTMLLabelElement>('nameLabel')
const site = useSiteStore()
const urlInput = useTemplateRef<InstanceType<typeof AppInput>>('urlInput')
async function focusInvalid() {
  await nextTick()
  const first = nameLabel.value?.closest('fieldset')?.querySelector<HTMLElement>('.field-error')
  const field = first?.previousElementSibling?.querySelector<HTMLElement>('input,textarea')
  if (field) {
    field.focus()
    field.scrollIntoView?.({ block: 'nearest' })
  } else urlInput.value?.focus()
}
defineExpose({ focusInvalid })
// 输入法回车用于选词，只有普通回车结束当前标签。
function finishTag(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  draft.tags = tags.value.length ? tags.value.join('，') + '，' : ''
}
</script>
<template>
  <label ref="nameLabel">
    <span class="field-label">工具名称</span>
    <AppInput required maxlength="48" v-model.trim="draft.name" />
  </label>
  <p class="field-error" role="alert" v-if="errors?.name">{{ errors?.name }}</p>
  <label>
    <span class="field-label">工具网址</span>
    <AppInput
      type="url"
      ref="urlInput"
      required
      maxlength="2048"
      placeholder="https://"
      v-model.trim="draft.url"
    />
  </label>
  <p class="field-error" role="alert" v-if="urlError || errors?.url">{{ urlError || errors?.url }}</p>
  <label>
    <span class="field-label">分类</span>
    <AppSelect
      v-model="draft.category"
      aria-label="分类"
      placeholder="选择分类"
      :options="
        (site.config?.tools.categories ?? []).map((item) => ({ value: item.code, label: item.label }))
      "
    />
  </label>
  <p class="field-error" role="alert" v-if="errors?.category">{{ errors?.category }}</p>
  <label>
    <span class="field-label">
      简介
      <small id="description-count">{{ draft.description.length }} / 160</small>
    </span>
    <AppTextarea
      required
      maxlength="160"
      aria-describedby="description-count"
      :placeholder="
        draft.category === 'other' ? '请说明工具用途，方便审核时归类' : '这个工具可以帮用户做什么？'
      "
      v-model.trim="draft.description"
    />
  </label>
  <p class="field-error" role="alert" v-if="errors?.description">{{ errors?.description }}</p>
  <label>
    标签
    <AppInput
      placeholder="多个标签用逗号分隔"
      v-model="draft.tags"
      @blur="draft.tags = tags.join('，')"
      @keydown.enter="finishTag"
    />
  </label>
  <div class="suggestions">
    <button
      type="button"
      class="chip"
      v-for="t in site.config?.tools.suggestedTags"
      :key="t"
      :aria-pressed="tags.includes(t)"
      @click="toggle(t)"
    >
      # {{ t }}
    </button>
  </div>
</template>
<style scoped>
.field-label:before {
  content: '*';
  margin-right: 4px;
  color: var(--error);
}
.field-error {
  font-size: 13px;
  margin: -6px 0 10px;
  line-height: 1.5;
}
label:has(+ .field-error) :deep(:is(.el-input__wrapper, .el-textarea__inner, .el-select__wrapper)) {
  box-shadow: inset 0 0 0 1px var(--error);
}
#description-count {
  float: right;
  font-weight: 400;
  color: var(--muted);
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.suggestions button {
  white-space: normal;
  overflow-wrap: anywhere;
}

[role='alert'] {
  color: var(--error);
}
</style>
