<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, useId } from 'vue'
import AppIcon from './AppIcon.vue'
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const heading = useId()
// 从面板内按下再移到遮罩松手时，浏览器也会向 dialog 派发 click。
let pressedBackdrop = false
function trackPress(event: PointerEvent) {
  pressedBackdrop = event.target === dialog.value
}
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>
<template>
  <dialog
    ref="dialog"
    class="phone-sheet"
    :aria-labelledby="heading"
    @cancel.prevent="emit('close')"
    @pointerdown="trackPress"
    @click.self="pressedBackdrop && emit('close')"
  >
    <div class="sheet-frame">
      <header>
        <h2 :id="heading">{{ title }}</h2>
        <button type="button" class="plain" aria-label="关闭" @click="emit('close')">
          <AppIcon name="close" :size="20" />
        </button>
      </header>
      <div class="sheet-body"><slot /></div>
      <slot name="footer" />
    </div>
  </dialog>
</template>
<style scoped>
dialog.phone-sheet {
  position: fixed;
  inset: auto 0 0;
  margin: 0 auto;
  padding: 0;
  width: 100%;
  max-width: 560px;
  max-height: 100dvh;
  border: none;
  border-radius: 22px 22px 0 0;
  color: var(--ink);
  background: var(--surface);
}
.sheet-frame {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  max-height: 86dvh;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
}
.sheet-body {
  overflow: auto;
  overscroll-behavior: contain;
  padding-block: 4px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 8px 4px;
}
header h2 {
  font-size: 18px;
  white-space: normal;
  overflow-wrap: anywhere;
  min-width: 0;
}
header button {
  flex: none;
  width: 44px;
  height: 44px;
  color: var(--muted);
}
</style>
