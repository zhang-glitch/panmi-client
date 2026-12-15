<script setup lang="ts">
import { ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { getSuggestions } from '@/api/search'

const props = defineProps<{ keyword: string }>()
const emit = defineEmits<{ search: [string] }>()
const inputText = ref(props.keyword)
const focus = ref(false)
const items = ref<string[]>([])
const selectedIndex = ref(-1)
const input = ref<HTMLInputElement>()
watch(
  () => props.keyword,
  (v) => (inputText.value = v),
)
watch([inputText, focus], ([v, active], _, cleanup) => {
  items.value = []
  selectedIndex.value = -1
  if (!active || !v.trim()) return
  const controller = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const r = await getSuggestions(v.trim(), controller.signal)
      if (!controller.signal.aborted) items.value = r.items
    } catch {
      // 联想不可用时仍允许提交原关键词。
    }
  }, 220)
  cleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
})
function submit(value = items.value[selectedIndex.value] || inputText.value) {
  if (!value.trim()) {
    input.value?.focus()
    return
  }
  input.value?.blur()
  emit('search', value.trim())
}

function key(e: KeyboardEvent) {
  // 输入法选词优先，避免方向键同时改变联想结果。
  if (e.isComposing) return
  if (e.key === 'Escape') {
    items.value = []
    selectedIndex.value = -1
  }
  if (items.value.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault()
    const count = items.value.length
    if (e.key === 'ArrowDown') selectedIndex.value = (selectedIndex.value + 1) % count
    else selectedIndex.value = selectedIndex.value <= 0 ? count - 1 : selectedIndex.value - 1
  }
}
</script>
<template>
  <form class="query" role="search" @submit.prevent="submit()">
    <div class="bar">
      <AppIcon name="search" :size="24" />
      <input
        v-model="inputText"
        ref="input"
        role="combobox"
        aria-label="搜索资料"
        :aria-expanded="!!items.length"
        aria-autocomplete="list"
        aria-controls="suggest"
        :aria-activedescendant="selectedIndex >= 0 ? 'opt' + selectedIndex : undefined"
        autocomplete="off"
        maxlength="50"
        enterkeyhint="search"
        placeholder="输入关键词，搜索网盘资料"
        @focus="focus = true"
        @blur="focus = false"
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
    <div id="suggest" role="listbox" :hidden="!items.length">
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
