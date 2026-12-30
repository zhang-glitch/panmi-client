<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { useSiteStore } from '@/stores/site'
import { attributes, type useToolDraft } from './useToolDraft'
const { model, urlError } = defineProps<{ model: ReturnType<typeof useToolDraft>; urlError: string }>()
const { draft, tags, toggle, submitted, issues } = model
const errors = computed(() => (submitted.value ? issues.value : undefined))
const nameLabel = useTemplateRef<HTMLLabelElement>('nameLabel')
const id = useId()
const site = useSiteStore()
const suggestions = computed(() =>
  site.config?.tools.suggestedTags?.filter((t) => !attributes.flat().includes(t)),
)
const urlInput = useTemplateRef<InstanceType<typeof AppInput>>('urlInput')
async function focusInvalid() {
  await nextTick()
  const first = nameLabel.value?.closest('fieldset')?.querySelector<HTMLElement>('.field-error')
  const field = first?.previousElementSibling?.querySelector<HTMLElement>('input,textarea')
  if (field) {
    field.focus()
    field.closest('.tool-field')!.scrollIntoView?.({ block: 'nearest' })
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
          placeholder="例如在线画板"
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
          <small id="description-count" :class="{ near: draft.description.length >= 144 }">
            {{ draft.description.length }} / 160
          </small>
        </span>
        <AppTextarea
          required
          :aria-invalid="errors?.description ? true : undefined"
          :aria-errormessage="errors?.description ? id + '-description' : undefined"
          maxlength="160"
          aria-describedby="description-count"
          :autosize="{ minRows: 3, maxRows: 5 }"
          :placeholder="draft.category === 'other' ? '说明工具用途' : '例如，在线压缩图片，无需注册'"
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
          :aria-invalid="errors?.tags ? true : undefined"
          :aria-errormessage="errors?.tags ? id + '-tags' : undefined"
          v-model="draft.tags"
          @blur="draft.tags = tags.join('，')"
          @keydown.enter="finishTag"
        />
      </label>
      <p class="field-error input-problem" :id="id + '-tags'" role="alert" v-if="errors?.tags">
        {{ errors.tags }}
      </p>
      <div class="suggestions" v-if="suggestions?.length">
        <button
          type="button"
          class="chip"
          v-for="t in suggestions"
          :key="t"
          :aria-pressed="tags.includes(t)"
          @click="toggle(t)"
        >
          {{ t }}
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
  row-gap: 6px;
}
.field-label {
  display: flex;
  align-items: center;
  color: var(--ink);
  font-size: 14px;
  font-weight: 500;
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
#description-count.near {
  color: var(--error);
  font-weight: 600;
}
.tool-field label :deep(:is(.app-input, .app-textarea, .app-select)) {
  margin-top: 0;
}
.suggestions {
  --tag-gap: 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px var(--tag-gap);
  margin-top: 8px;
}
.suggestions button.chip {
  position: relative;
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
  min-height: 28px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: var(--action-font-small);
  line-height: 1.5;
  box-shadow: none;
}
/* 用行间留白扩大点击范围，保留紧凑的标签外观。 */
.suggestions button.chip::before {
  content: '';
  position: absolute;
  inset: -4px calc(var(--tag-gap) / -2);
}
.suggestions button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--tint);
}
.suggestions button[aria-pressed='false'] {
  color: var(--secondary);
  background: var(--bg);
}
@media (hover: hover) and (pointer: fine) {
  .suggestions button.chip[aria-pressed='false']:hover {
    color: var(--accent);
    background: var(--hover-surface);
  }
}
@media (max-width: 480px) {
  .suggestions {
    --tag-gap: 4px;
  }
  .suggestions button.chip {
    padding-inline: 5px;
  }
  .tool-fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
</style>
