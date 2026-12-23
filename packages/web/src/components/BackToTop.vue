<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
const props = defineProps<{ inline?: boolean }>()
const visible = ref(false)
const bottom = ref(20)
function update() {
  visible.value = window.scrollY > Math.min(280, window.innerHeight * 0.5)
}
// 仅在回顶按钮显示时测量底栏，滚动过程中不反复强制布局。
watch(visible, (shown, _, cleanup) => {
  if (!shown || props.inline) return
  let bars: Element[] = []
  function position() {
    const top = bars.reduce((min, el) => {
      const box = el.getBoundingClientRect()
      return box.height ? Math.min(min, box.top) : min
    }, window.innerHeight)
    bottom.value = Math.max(20, window.innerHeight - top + 12)
  }
  const resize = new ResizeObserver(position)
  function observe() {
    const next = Array.from(document.querySelectorAll('#bottom, .admin-save'))
    if (next.length === bars.length && next.every((el, i) => el === bars[i])) return
    resize.disconnect()
    bars = next
    bars.forEach((el) => resize.observe(el))
    position()
  }
  const changes = new MutationObserver(observe)
  changes.observe(document.body, { childList: true, subtree: true })
  bottom.value = 20
  observe()
  window.addEventListener('resize', position)
  cleanup(() => {
    resize.disconnect()
    changes.disconnect()
    window.removeEventListener('resize', position)
  })
})
onMounted(() => {
  update()
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
})
onUnmounted(() => {
  window.removeEventListener('scroll', update)
  window.removeEventListener('resize', update)
})
function up(event: MouseEvent) {
  if (event.detail === 0)
    document.querySelector<HTMLElement>('#top .logo')?.focus({ preventScroll: true })
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
</script>
<template>
  <button
    v-if="visible"
    class="back-top"
    :class="{ inline }"
    type="button"
    aria-label="回到顶部"
    title="回到顶部"
    :style="inline ? undefined : { bottom: bottom + 'px' }"
    @click="up"
  >
    <AppIcon name="arrow" :size="21" />
  </button>
</template>
<style scoped>
.back-top {
  position: fixed;
  z-index: 8;
  right: max(12px, env(safe-area-inset-right));
  height: 44px;
  width: 44px;
  border-radius: 50%;
  background: var(--surface);
  color: var(--accent);
  box-shadow: 0 3px 15px #14263a22;
  border: var(--edge);
}
.back-top.inline {
  position: static;
  flex: none;
  width: 34px;
  height: 36px;
  border-radius: 10px;
  box-shadow: none;
  border: none;
  background: var(--tint);
}
.back-top.inline:hover {
  background: var(--button);
}
.back-top svg {
  transform: rotate(-90deg);
}
.back-top:hover {
  color: white;
  background: var(--button);
}
body:has(dialog[open], #panel, .app-confirm) .back-top {
  display: none;
}
@media (min-width: 1280px) {
  .results .back-top:not(.inline) {
    right: 31px;
  }
}
@media (min-width: 768px) and (max-height: 370px) {
  .with-codes .results .back-top:not(.inline) {
    right: 102px;
  }
}
@media (max-width: 1150px) {
  body:has(.admin-shell) .back-top {
    right: auto;
    left: max(10px, env(safe-area-inset-left));
  }
  body:has(input:focus, textarea:focus) .back-top:not(.inline) {
    display: none;
  }
}
</style>
