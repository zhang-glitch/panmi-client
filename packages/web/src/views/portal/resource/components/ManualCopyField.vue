<script setup lang="ts">
import { onMounted, ref } from 'vue'

defineProps<{ value: string; label: string }>()
defineEmits<{ done: [] }>()
const field = ref<HTMLInputElement | HTMLTextAreaElement>()
// 仅在自动复制失败后挂载。全选原文，同时让长链接从域名开始显示。
function selectText() {
  const input = field.value!
  input.focus()
  input.select()
  input.scrollLeft = 0
  input.scrollTop = 0
}
onMounted(() => {
  selectText()
  field.value!.scrollIntoView?.({ block: 'nearest' })
})
</script>
<template>
  <div class="manual-copy">
    <div class="manual-head">
      <span role="status">已选中，请手动复制</span>
      <button type="button" class="link" @click="$emit('done')">返回</button>
    </div>
    <textarea
      v-if="value.includes('\n')"
      ref="field"
      readonly
      :value="value"
      :aria-label="label"
      @click="selectText"
    />
    <input
      v-else
      ref="field"
      readonly
      type="text"
      :value="value"
      :aria-label="label"
      @click="selectText"
    />
  </div>
</template>
<style scoped>
.manual-copy {
  display: grid;
  align-content: center;
  gap: 3px;
}
.manual-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--secondary);
}
.manual-head .link {
  color: var(--accent);
  font-weight: 600;
  min-height: 28px;
  padding-inline: 6px;
  font-size: inherit;
}
.manual-copy :is(input, textarea) {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  font-size: 14px;
  color: var(--ink);
  background: var(--surface);
  border: var(--edge);
  border-radius: 10px;
}
.manual-copy textarea {
  height: 112px;
  padding-block: 8px;
  resize: vertical;
  line-height: 1.5;
}
.manual-copy :is(input, textarea):focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--tint);
}
</style>
