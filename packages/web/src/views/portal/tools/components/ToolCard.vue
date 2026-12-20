<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { Tool } from '@/api/tools'
defineProps<{ tool: Tool; busy: boolean }>()
defineEmits<{ favorite: [] }>()
const broken = ref(false)
</script>
<template>
  <article class="content-card">
    <div>
      <img
        v-if="tool.iconUrl && !broken"
        :src="tool.iconUrl"
        alt=""
        referrerpolicy="no-referrer"
        @error="broken = true"
      />
      <b v-else aria-hidden="true">{{ tool.name[0].toUpperCase() }}</b>
      <h3>
        <a :href="tool.url" target="_blank" rel="noopener noreferrer">
          {{ tool.name }}
          <AppIcon name="jump" :size="15" />
        </a>
      </h3>
      <button
        class="plain"
        :aria-label="tool.isFavorite ? '取消收藏' : '收藏工具'"
        :aria-pressed="tool.isFavorite"
        :disabled="busy"
        @click="$emit('favorite')"
      >
        <BrandLoading compact icon-only v-if="busy" />
        <AppIcon v-else name="heart" />
      </button>
    </div>
    <p>{{ tool.description }}</p>
    <small>
      <span>{{ tool.tags.join(' · ') }}</span>
      <span>{{ tool.submitterName }} 提交</span>
    </small>
  </article>
</template>
<style scoped src="@/modules/tools/tool-card.css"></style>
<style scoped>
.content-card > div,
.content-card small {
  display: flex;
  align-items: center;
  gap: 12px;
}
.content-card small {
  justify-content: space-between;
}
img,
b {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  object-fit: cover;
  border-radius: 14px;
  background: #6b5cb5;
  color: white;
  font-size: 23px;
}
article:nth-child(3n + 2) b {
  background: #137c79;
}
article:nth-child(3n) b {
  background: #245282;
}
h3 {
  min-width: 0;
}
button {
  margin-left: auto;
}
[aria-pressed='true'] svg {
  fill: currentColor;
  color: var(--accent);
}
small {
  color: var(--muted);
  flex-wrap: wrap;
}
</style>
