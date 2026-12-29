<script lang="ts">
function loadDirector() {
  return import('./actor/director')
}
</script>

<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import type { Chapter } from './actor/poses'
import portrait from './art/portrait.webp'
import { useWebGL, waitForAsset } from './useWebGL'

const props = defineProps<{ chapter: Chapter; paused: boolean; hidden: boolean }>()
const emit = defineEmits<{ fallback: [] }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const ready = ref(false)
const { player, fallback } = useWebGL(
  canvas,
  // 模型已在独立的多重采样缓冲区完成抗锯齿，最终画布只合成一张全屏贴图。
  { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' },
  async (el, signal) => {
    // 贴图与渲染模块并行加载。退出或上下文丢失时立即撤销图片请求。
    const image = new Image()
    const loaded = new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = reject
      image.crossOrigin = 'anonymous'
      image.src = portrait
    })
    try {
      const [{ play }] = await waitForAsset(Promise.all([loadDirector(), loaded]), signal)
      if (signal.aborted) return
      return play(el, image, props.chapter, props.paused, () => (ready.value = true), props.hidden)
    } finally {
      image.onload = image.onerror = null
      if (signal.aborted) image.removeAttribute('src')
    }
  },
  () => {
    ready.value = false
    emit('fallback')
  },
)
watch(
  () => [props.chapter, props.paused, props.hidden],
  () => player.value?.change(props.chapter, props.paused, props.hidden),
  { flush: 'post' },
)
</script>
<template>
  <canvas
    ref="canvas"
    aria-hidden="true"
    class="actor"
    :class="{ live: ready && !hidden }"
    @webglcontextlost="fallback"
  />
</template>
