<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ref, watch } from 'vue'
const props = defineProps<{ src: string; name: string; description: string }>()
const failed = ref(false)
watch(
  () => props.src,
  () => (failed.value = false),
)
</script>
<template>
  <figure>
    <h3>{{ name }}</h3>
    <div v-if="failed" class="retry-note" role="alert">
      <span>图片加载失败</span>
      <button type="button" class="quiet" @click="failed = false">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <img v-else :key="src" :src :alt="name" width="184" height="184" @error="failed = true" />
    <figcaption v-if="description">{{ description }}</figcaption>
  </figure>
</template>
<style scoped>
figure {
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 10px;
  overflow-wrap: anywhere;
  margin: 0;
  min-width: 0;
}
h3 {
  font-size: 17px;
  color: var(--ink);
}
img {
  background: white;
  object-fit: contain;
  max-width: 100%;
  border: 1px solid #d9e3ef;
  border-radius: 14px;
  padding: 10px;
}
figcaption {
  font-size: 13px;
  color: var(--secondary);
}
</style>
