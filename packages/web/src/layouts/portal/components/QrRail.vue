<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import type { PublicQrEntry } from '@panmi/shared'
import QrPreview from '@/modules/site/QrPreview.vue'

const props = defineProps<{ codes: PublicQrEntry[] }>()
const list = ref<HTMLElement>()
defineExpose({
  loadedImages: () => list.value?.querySelectorAll('img') ?? [],
})
const scrollable = computed(() => props.codes.length > 2)
const groups = computed(() =>
  scrollable.value ? [props.codes.slice(0, 2), props.codes.slice(2)] : [props.codes],
)
const loaded = reactive(new Set<string>())
const atStart = ref(true)
const atEnd = ref(false)
const observe = typeof IntersectionObserver !== 'undefined'

// 每个入口先占好位置，进入滚动区再请求图片。滚回时保留已加载的图片和重试状态。
onMounted(() => {
  const root = list.value!
  watch(
    groups,
    (_, __, cleanup) => {
      root.scrollTop = root.scrollLeft = 0
      loaded.clear()
      atStart.value = true
      atEnd.value = false
      if (!scrollable.value || !observe) return
      const figures = root.querySelectorAll('figure')
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const el = entry.target as HTMLElement
            if (entry.intersectionRatio >= 0.01) loaded.add(el.dataset.id!)
            if (el === figures[0]) atStart.value = entry.intersectionRatio >= 0.99
            if (el === figures[figures.length - 1]) atEnd.value = entry.intersectionRatio >= 0.99
          }
        },
        { root, threshold: [0, 0.01, 0.99] },
      )
      for (const child of figures) observer.observe(child)
      cleanup(() => observer.disconnect())
    },
    { flush: 'post', immediate: true },
  )
})

// 窄屏页脚横向排列。普通鼠标也能浏览，抵达两端后继续滚动页面。
function wheel(event: WheelEvent) {
  const el = event.currentTarget as HTMLElement
  const max = el.scrollWidth - el.clientWidth
  if (!max || event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return
  if (event.deltaY < 0 ? el.scrollLeft <= 0 : el.scrollLeft >= max - 1) return
  event.preventDefault()
  el.scrollLeft +=
    event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1)
}
</script>
<template>
  <aside class="qr-rail" aria-label="扫码关注">
    <div
      ref="list"
      class="codes"
      :class="{ scrollable, before: !atStart, after: !atEnd }"
      :tabindex="scrollable ? 0 : undefined"
      :role="scrollable ? 'group' : undefined"
      :aria-label="scrollable ? '二维码列表，可滚动查看更多' : undefined"
      @wheel="wheel"
    >
      <div v-for="(group, index) in groups" :key="index" class="stack">
        <QrPreview
          v-for="code in group"
          :key="code.id"
          :data-id="code.id"
          :src="code.imageUrl"
          :name="code.name"
          :description="code.description"
          :deferred="observe && index > 0 && !loaded.has(code.id)"
          compact
        />
      </div>
    </div>
  </aside>
</template>
<style scoped>
.qr-rail {
  --qr-size: 120px;
  width: min(100%, 354px);
  padding-bottom: 20px;
  margin: 0 auto;
  color: var(--secondary);
}
.codes {
  display: flex;
  justify-content: center;
  min-width: 0;
}
.stack {
  display: contents;
}
.stack > figure {
  flex: 0 0 50%;
  padding: 0 8px;
}
.stack + .stack > figure:first-child,
.stack > figure + figure {
  border-left: var(--edge);
}
.codes.scrollable {
  --axis: to right;
  --from: black;
  --to: black;
  justify-content: flex-start;
  overflow: auto hidden;
  scrollbar-width: none;
  mask-image: linear-gradient(var(--axis), var(--from), black 10px, black calc(100% - 10px), var(--to));
}
.scrollable.before {
  --from: transparent;
}
.scrollable.after {
  --to: transparent;
}
.scrollable::-webkit-scrollbar {
  display: none;
}
.qr-rail:has(.codes:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 14px;
}
@media (min-width: 1100px) and (min-height: 620px) {
  .qr-rail {
    --qr-size: clamp(100px, 16.5dvh, 120px);
    position: fixed;
    z-index: 7;
    right: clamp(12px, 2vw - 12px, 32px);
    top: 50%;
    transform: translateY(-50%);
    width: 150px;
    padding: 2px 14px;
    background: var(--surface);
    border: 1px solid color-mix(in srgb, var(--line) 75%, transparent);
    border-radius: 16px;
    box-shadow:
      0 6px 24px #1239640d,
      0 1px 4px #12396409;
  }
  .codes,
  .stack {
    display: block;
  }
  .stack > figure {
    padding: 7px 0 10px;
  }
  .stack + .stack > figure:first-child,
  .stack > figure + figure {
    border-left: 0;
    border-top: var(--edge);
  }
  .codes.scrollable {
    --axis: to bottom;
    overflow: hidden auto;
  }
  /* 前两项按实际内容撑开可视区，后续入口只扩展可滚动范围。 */
  .stack + .stack {
    height: 0;
  }
}
</style>
