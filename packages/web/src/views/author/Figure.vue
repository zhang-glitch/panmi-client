<script lang="ts">
// 动态导入放在模块作用域，避免慢网下预加载回调持有已卸载的组件。
function loadToy() {
  return import('./toy')
}
</script>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useWebGL, waitForAsset } from './useWebGL'

const props = withDefaults(defineProps<{ paused: boolean; fallback: string; active?: boolean }>(), {
  active: true,
})
const emit = defineEmits<{ ready: []; failed: [] }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const failed = ref(false)
const { player: toy, fallback: lost } = useWebGL(
  canvas,
  { alpha: true, antialias: true },
  async (el, signal) => {
    const { mountToy } = await waitForAsset(loadToy(), signal)
    if (!signal.aborted) return mountToy(el, props.paused)
  },
  () => {
    failed.value = true
    emit('failed')
  },
)
const ready = computed(() => !!toy.value)
watch(ready, (value) => {
  if (value) emit('ready')
})
watch(
  () => props.active,
  (value) => toy.value?.setActive(value),
  { flush: 'post' },
)
watch(
  () => props.paused,
  (value) => toy.value?.pause(value),
)
</script>
<template>
  <div class="toy">
    <img v-if="!ready" :src="fallback" alt="" />
    <canvas
      ref="canvas"
      :tabindex="ready ? 0 : -1"
      aria-label="3D 手办，左右拖动或按方向键旋转，轻点挥手"
      @touchstart.stop
      @touchend.stop
      @webglcontextlost="lost"
    />
    <button v-if="ready" @click="toy?.turn()">⟳　{{ paused ? '换个角度' : '转一圈' }}</button>
    <span v-else role="status">{{ failed ? '当前设备无法显示 3D 手办' : '正在加载手办…' }}</span>
  </div>
</template>
<style scoped>
.toy {
  width: 100%;
  height: 100%;
  min-height: 0;
  position: relative;
}
canvas,
img {
  display: block;
  width: 100%;
  height: 100%;
  position: absolute;
  object-fit: contain;
  inset: 0;
}
canvas {
  touch-action: pan-y;
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
button,
span {
  position: absolute;
  right: 2%;
  bottom: 1%;
  font-size: 14px;
  min-height: 40px;
}
span {
  background: #fff9f0;
  padding: 0.7em;
  border-radius: 1em;
}
button:hover {
  color: #bc4b00;
}
</style>
