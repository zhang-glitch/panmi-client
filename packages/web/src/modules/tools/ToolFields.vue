<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useSiteStore } from '@/stores/site'
import type { useToolDraft } from './useToolDraft'
const { model, urlError } = defineProps<{ model: ReturnType<typeof useToolDraft>; urlError: string }>()
const { draft, tags, toggle } = model
const site = useSiteStore()
const urlInput = useTemplateRef<HTMLInputElement>('urlInput')
defineExpose({ focusUrl: () => urlInput.value?.focus() })
// 输入法回车用于选词，只有普通回车结束当前标签。
function finishTag(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  draft.tags = tags.value.length ? tags.value.join('，') + '，' : ''
}
</script>
<template>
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
  <p role="alert" v-if="urlError">{{ urlError }}</p>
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
    <textarea
      required
      maxlength="160"
      aria-describedby="description-count"
      :placeholder="
        draft.category === 'other' ? '请说明工具用途，方便审核时归类' : '这个工具可以帮用户做什么？'
      "
      v-model.trim="draft.description"
    />
    <small id="description-count">{{ draft.description.length }} / 160</small>
  </label>
  <label>
    标签
    <input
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
#description-count {
  display: block;
  text-align: right;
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
