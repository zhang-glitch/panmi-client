<script setup lang="ts">
import type { Resource } from '@panmi/shared'
import { formatBytes, formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{ resource: Resource; drive: string; unlocked: boolean }>()
defineEmits<{ details: [title: boolean] }>()
</script>
<template>
  <article class="result">
    <span class="file"><AppIcon name="file" :size="22" /></span>
    <div class="itemtext">
      <h3>
        <button
          type="button"
          class="result-title"
          :data-resource="resource.id"
          @click="$emit('details', true)"
        >
          {{ resource.title }}
        </button>
      </h3>
      <div class="meta">
        <span class="disk">{{ drive }}</span>
        <time>{{ formatDate(resource.publishedAt) }}</time>
        <span>来源：{{ resource.source }}</span>
        <span>{{ formatBytes(resource.sizeBytes) }}</span>
      </div>
    </div>
    <div class="actions">
      <small v-if="unlocked">已解锁</small>
      <button :data-resource="resource.id" class="detail" @click="$emit('details', false)">
        查看详情
        <AppIcon name="arrow" :size="16" />
      </button>
    </div>
  </article>
</template>
