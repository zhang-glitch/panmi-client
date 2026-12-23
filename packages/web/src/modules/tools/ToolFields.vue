<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { useSiteStore } from '@/stores/site'
import type { useToolDraft } from './useToolDraft'
const { model, urlError } = defineProps<{ model: ReturnType<typeof useToolDraft>; urlError: string }>()
const { draft, tags, toggle, submitted, issues } = model
const errors = computed(() => (submitted.value ? issues.value : undefined))
const nameLabel = useTemplateRef<HTMLLabelElement>('nameLabel')
const id = useId()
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
  <div class="tool-fields">
    <div class="tool-field">
      <label ref="nameLabel">
        <span class="field-label required-label">工具名称</span>
        <AppInput
          :aria-invalid="errors?.name ? true : undefined"
          :aria-errormessage="errors?.name ? id + '-name' : undefined"
          required
          placeholder="例如：在线画板"
          maxlength="48"
          v-model.trim="draft.name"
        />
      </label>
      <p class="field-error input-problem" :id="id + '-name'" role="alert" v-if="errors?.name">
        {{ errors?.name }}
      </p>
    </div>
    <div class="tool-field">
      <label>
        <span class="field-label required-label">分类</span>
        <AppSelect
          v-model="draft.category"
          :aria-invalid="errors?.category ? true : undefined"
          :aria-errormessage="errors?.category ? id + '-category' : undefined"
          aria-label="分类"
          aria-required="true"
          placeholder="选择分类"
          :options="
            (site.config?.tools.categories ?? []).map((item) => ({
              value: item.code,
              label: item.label,
            }))
          "
        />
      </label>
      <p class="field-error input-problem" :id="id + '-category'" role="alert" v-if="errors?.category">
        {{ errors?.category }}
      </p>
    </div>
    <div class="tool-field">
      <label>
        <span class="field-label required-label">工具网址</span>
        <AppInput
          :aria-invalid="urlError || errors?.url ? true : undefined"
          :aria-errormessage="urlError || errors?.url ? id + '-url' : undefined"
          type="url"
          ref="urlInput"
          required
          maxlength="2048"
          placeholder="https://example.com"
          v-model.trim="draft.url"
        />
      </label>
      <p class="field-error input-problem" :id="id + '-url'" role="alert" v-if="urlError || errors?.url">
        {{ urlError || errors?.url }}
      </p>
    </div>
    <div class="tool-field">
      <label>
        <span class="field-label required-label">
          简介
          <small id="description-count">{{ draft.description.length }} / 160</small>
        </span>
        <AppTextarea
          required
          :aria-invalid="errors?.description ? true : undefined"
          :aria-errormessage="errors?.description ? id + '-description' : undefined"
          maxlength="160"
          aria-describedby="description-count"
          :placeholder="
            draft.category === 'other' ? '请说明工具用途，方便审核时归类' : '这个工具可以帮用户做什么？'
          "
          v-model.trim="draft.description"
        />
      </label>
      <p
        class="field-error input-problem"
        :id="id + '-description'"
        role="alert"
        v-if="errors?.description"
      >
        {{ errors?.description }}
      </p>
    </div>
    <div class="tool-field">
      <label>
        <span class="field-label">标签</span>
        <AppInput
          placeholder="多个标签用逗号分隔"
          v-model="draft.tags"
          @blur="draft.tags = tags.join('，')"
          @keydown.enter="finishTag"
        />
      </label>
      <div class="suggestions" v-if="site.config?.tools.suggestedTags?.length">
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
    </div>
  </div>
</template>
<style scoped>
.tool-fields {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 16px;
}
.tool-field {
  min-width: 0;
}
.tool-field:nth-child(n + 3) {
  grid-column: 1 / -1;
}
.tool-field label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: 0;
}
.field-label {
  display: flex;
  align-items: center;
  color: var(--ink);
}
.field-label small {
  color: var(--muted);
  font-weight: 400;
  font-size: 12px;
}
#description-count {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.suggestions button.chip {
  white-space: normal;
  overflow-wrap: anywhere;
  min-height: 30px;
  padding-inline: 10px;
  border-radius: 16px;
  font-size: 13px;
}
.suggestions button[aria-pressed='false'] {
  color: var(--secondary);
  background: var(--weak);
}
@media (max-width: 480px) {
  .tool-fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
</style>
