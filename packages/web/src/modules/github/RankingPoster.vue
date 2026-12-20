<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, ref, watch } from 'vue'
import { posterGeometry, type Sheet } from './poster/geometry'
import { renderPoster } from './poster/renderer'
import { detail, count } from './ranking'
const props = defineProps<{ data: Sheet }>()
const geo = computed(() => posterGeometry(props.data))
const host = ref<HTMLElement>()
const attempt = ref(0)
const state = ref('')
// 预览仅替换自己的画布。切换模板时丢弃未完成的旧图。
watch(
  [() => props.data, attempt],
  async ([data], _, cleanup) => {
    let active = true
    cleanup(() => {
      active = false
    })
    state.value = '绘制中…'
    // 绘制成功后再原子替换，等待期间保留上次的画布并禁用链接。
    try {
      const canvas = await renderPoster(data)
      if (!active) return
      host.value!.replaceChildren(canvas)
      state.value = ''
    } catch {
      if (active) {
        host.value?.replaceChildren()
        state.value = '海报素材加载失败，请重试或切换到列表'
      }
    }
  },
  { immediate: true },
)
</script>
<template>
  <article
    class="poster"
    :aria-busy="state === '绘制中…'"
    :style="{ aspectRatio: '1080/' + geo.height }"
  >
    <div ref="host" aria-hidden="true"></div>
    <p v-if="state" role="status">
      <BrandLoading v-if="state === '绘制中…'">{{ state }}</BrandLoading>
      <template v-else>{{ state }}</template>
      <button v-if="state !== '绘制中…'" class="link" @click="attempt++">重试</button>
    </p>
    <a
      v-for="(repo, i) in data.items"
      :inert="!!state"
      :key="repo.url"
      :href="repo.url"
      :title="detail(repo)"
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
p {
  position: absolute;
  inset: 10% 5% auto;
  border-radius: 16px;
  background: var(--surface);
  text-align: center;
  padding: 20px;
}
a {
  position: absolute;
  left: 5%;
  width: 90%;
  border-radius: 10px;
}
a:hover,
a:focus-visible {
  background: #3dbbb018;
  outline: 2px solid var(--teal);
}
a > span {
  position: absolute;
  inset: 0;
  opacity: 0;
  overflow: hidden;
}
</style>
