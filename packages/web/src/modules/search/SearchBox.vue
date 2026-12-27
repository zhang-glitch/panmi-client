<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import { ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useSuggestions } from './useSuggestions'

const props = defineProps<{ keyword: string }>()
const emit = defineEmits<{ search: [string] }>()
const inputText = ref(props.keyword)
const { composing, focus, items, selectedIndex, key } = useSuggestions(inputText)
defineExpose({
  keywordDraft: () => inputText.value.trim(),
  focus: () => input.value?.focus(),
  // 缓存页复活或同一历史位置重新入栈时，由外层主动把草稿对齐到已提交关键词。
  sync: () => {
    inputText.value = props.keyword
  },
})
const input = ref<InstanceType<typeof AppInput>>()
const list = ref<HTMLElement>()
// 焦点保持在输入框，浏览器不会自动滚动到 aria-activedescendant。
watch(
  selectedIndex,
  (index) => {
    if (index >= 0) list.value!.children[index].scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' },
)
watch(
  () => props.keyword,
  (v) => (inputText.value = v),
)
function submit(value = items.value[selectedIndex.value] || inputText.value) {
  if (composing.value) return
  const keyword = value.trim()
  if (!keyword) {
    input.value?.focus()
    return
  }
  input.value?.blur()
  // 选择与当前查询相同的联想词时，路由不会变化，也要回填完整词。
  inputText.value = keyword
  emit('search', keyword)
}
</script>
<template>
  <form class="query" role="search" @submit.prevent="submit()">
    <div class="bar">
      <AppIcon name="search" :size="24" />
      <AppInput
        embedded
        v-model="inputText"
        ref="input"
        container-role="combobox"
        aria-label="搜索资料"
        :aria-expanded="!!items.length"
        aria-autocomplete="list"
        aria-controls="suggest"
        :aria-activedescendant="selectedIndex >= 0 ? 'opt' + selectedIndex : undefined"
        autocomplete="off"
        maxlength="50"
        enterkeyhint="search"
        placeholder="搜索网盘资料"
        @focus="focus = true"
        @blur="focus = false"
        @compositionstart="composing = true"
        @compositionend="composing = false"
        @keydown="key"
      />
      <button
        v-if="inputText"
        type="button"
        class="plain clear"
        aria-label="清空关键词"
        @click="
          () => {
            inputText = ''
            input?.focus()
          }
        "
      >
        <AppIcon name="close" :size="17" />
      </button>
      <button class="go">搜索</button>
    </div>
    <div id="suggest" ref="list" role="listbox" :hidden="!items.length">
      <button
        v-for="(word, i) in items"
        :key="word"
        :id="'opt' + i"
        type="button"
        class="suggest-item"
        role="option"
        tabindex="-1"
        :aria-selected="i === selectedIndex"
        @mousedown.prevent
        @click="submit(word)"
      >
        <AppIcon name="search" :size="16" />
        {{ word }}
      </button>
    </div>
  </form>
</template>

<style src="./search-box.css"></style>
