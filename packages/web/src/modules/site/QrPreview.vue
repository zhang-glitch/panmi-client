<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ref, watch } from 'vue'
const props = defineProps<{
  src: string
  name: string
  description: string
  compact?: boolean
  deferred?: boolean
}>()
const failed = ref(false)
watch(
  () => props.src,
  () => (failed.value = false),
)
</script>
<template>
  <figure :class="{ compact }">
    <h3 :title="compact ? name : undefined">{{ name }}</h3>
    <div v-if="deferred" class="placeholder" aria-hidden="true"></div>
    <div v-else-if="failed" class="retry-note" role="alert">
      <span>图片加载失败</span>
      <button type="button" class="quiet" @click="failed = false">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <img v-else :key="src" :src :alt="name" width="184" height="184" @error="failed = true" />
    <figcaption v-if="description" :title="compact ? description : undefined">
      {{ description }}
    </figcaption>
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
.compact {
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  align-content: start;
}
.compact .placeholder {
  background: var(--weak);
}
.compact .placeholder,
.compact img,
.compact .retry-note {
  grid-row: 1;
  width: min(100%, var(--qr-size));
  aspect-ratio: 1;
  height: auto;
  padding: 5px;
  border: 0;
  border-radius: 7px;
  margin-bottom: 0;
}
.compact .retry-note {
  font-size: 12px;
  align-content: center;
}
.compact h3 {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
}
.compact figcaption {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 17px;
  text-wrap: balance;
  color: var(--muted);
}
</style>
