<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, ref, watch } from 'vue'
import { posterGeometry, type Sheet } from './poster/geometry'
import { renderPoster } from './poster/renderer'
import { detail, count } from './ranking'
// 请求期间也保持组件挂载，直到第一张画布可展示才结束同一次加载。
const props = defineProps<{ data: Sheet | undefined }>()
const geo = computed(() => props.data && posterGeometry(props.data))
const host = ref<HTMLElement>()
const attempt = ref(0)
const ready = ref(false)
const drawing = ref(false)
const failed = ref(false)
function currentCanvas(sheet: Sheet) {
  if (ready.value && !drawing.value && sheet === props.data) return host.value?.querySelector('canvas')
}
defineExpose({ ready, currentCanvas })
watch(
  [() => props.data, attempt],
  async ([data], _, cleanup) => {
    failed.value = false
    if (!data) {
      ready.value = false
      drawing.value = false
      return
    }
    let active = true
    cleanup(() => {
      active = false
    })
    drawing.value = true
    try {
      const canvas = await renderPoster(data)
      if (!active) return
      // 换模板时保留原图，绘制完成再一起切换画面和链接。
      host.value!.replaceChildren(canvas)
      ready.value = true
    } catch {
      if (!active) return
      host.value?.replaceChildren()
      ready.value = false
      failed.value = true
    } finally {
      if (active) drawing.value = false
    }
  },
  { immediate: true },
)
</script>
<template>
  <div v-if="!ready" class="end">
    <div v-if="failed" class="retry-note" role="alert">
      <span>海报绘制失败</span>
      <button class="quiet" @click="attempt++">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <BrandLoading v-else fill />
  </div>
  <article
    v-if="data && geo"
    v-show="ready"
    class="poster"
    :aria-busy="drawing"
    :style="{ aspectRatio: '1080/' + geo.height }"
  >
    <div ref="host" aria-hidden="true"></div>
    <a
      v-for="(repo, i) in data.items"
      :inert="drawing"
      :key="repo.url"
      :href="repo.url"
      target="_blank"
      rel="noopener noreferrer"
      :style="{
        top: ((geo.start + i * geo.step) * 100) / geo.height + '%',
        height: (geo.step * 100) / geo.height + '%',
      }"
    >
      <span>
        {{ i + 1 }} · {{ repo.owner }}/{{ repo.name }} · {{ detail(repo) }} ·
        {{ count(repo, data.mode) }}
      </span>
    </a>
  </article>
</template>
<style scoped>
.poster {
  position: relative;
  width: min(100%, 680px);
  margin: auto;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: var(--soft);
  background: var(--surface);
}
.poster :deep(canvas) {
  width: 100%;
  display: block;
}
.poster[aria-busy='true'] :deep(canvas) {
  opacity: 0.45;
}
a {
  position: absolute;
  left: 5%;
  width: 90%;
  border-radius: 10px;
}
a > span {
  position: absolute;
  inset: 0;
  opacity: 0;
  overflow: hidden;
}
</style>
