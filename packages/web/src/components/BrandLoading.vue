<script setup lang="ts">
import { useTemplateRef, watchPostEffect } from 'vue'
import BrandMark from './BrandMark.vue'
const props = defineProps<{ compact?: boolean; iconOnly?: boolean; fill?: boolean }>()
const root = useTemplateRef<HTMLElement>('root')

// 首屏从当前内容列的实际起点算起。筛选换行、横竖屏切换和底部安全区都会影响可用高度。
watchPostEffect((cleanup) => {
  const el = root.value
  if (!props.fill || !el || el.closest('dialog')) return
  const nav = document.getElementById('bottom')
  const measure = () => {
    const top = el.getBoundingClientRect().top
    el.style.setProperty('--loading-offset', Math.max(0, top) + (nav?.offsetHeight ?? 0) + 'px')
  }
  measure()
  // 加载区高度会影响被观察的 body，推迟到下一帧写入，避免同帧重复触发布局。
  let frame = 0
  function scheduleMeasure() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(measure)
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure)
  observer?.observe(document.body)
  if (nav) observer?.observe(nav)
  window.addEventListener('resize', measure)
  cleanup(() => {
    observer?.disconnect()
    if (frame) cancelAnimationFrame(frame)
    window.removeEventListener('resize', measure)
    el.style.removeProperty('--loading-offset')
  })
})
</script>
<template>
  <span ref="root" class="brand-loading" :class="{ compact, 'fill-loading': fill }" role="status">
    <span class="seek" aria-hidden="true"><BrandMark /></span>
    <slot v-if="!iconOnly">加载中…</slot>
    <span v-else class="sr-only">加载中…</span>
  </span>
</template>
<style scoped>
.brand-loading {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
  gap: 10px;
  font-size: 14px;
  color: var(--secondary);
  padding: 16px 0;
}
.fill-loading {
  --loading-room: max(80px, calc(100dvh - var(--loading-offset, 100dvh)));
  display: flex;
  align-self: start;
  width: 100%;
  min-height: var(--loading-room);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  overflow: hidden;
}
.seek {
  position: relative;
  width: 34px;
  margin: 0 5px 4px;
}
.seek .mark {
  width: 100%;
  height: auto;
  animation: brand-seek 1.6s infinite;
}
.seek::after {
  position: absolute;
  content: '';
  bottom: -14%;
  left: 15%;
  width: 70%;
  height: 8%;
  border-radius: 50%;
  background: #27b7b32b;
  animation: brand-shadow 1.6s infinite;
}
.compact {
  padding: 0;
  color: inherit;
  font-size: inherit;
  gap: 6px;
}
.compact .seek {
  width: 1.45em;
  margin: 0 3px;
}
:global(.primary .brand-loading .mark) {
  filter: brightness(1.6);
}
@keyframes brand-seek {
  0%,
  100% {
    transform: translate(-16%, 4%) rotate(-13deg);
  }
  32% {
    transform: translate(16%, -12%) rotate(12deg);
  }
  51% {
    transform: translate(16%, 3%) rotate(12deg) scale(1.09);
  }
  65% {
    transform: translate(16%, 3%) rotate(12deg);
  }
  84% {
    transform: translate(-8%, -10%) rotate(-9deg);
  }
}
@keyframes brand-shadow {
  0%,
  100% {
    transform: translateX(-18%);
  }
  32%,
  84% {
    opacity: 0.4;
    transform: scaleX(0.7);
  }
  51%,
  65% {
    transform: translateX(18%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .seek::after,
  .seek .mark {
    animation: none;
  }
}
</style>
