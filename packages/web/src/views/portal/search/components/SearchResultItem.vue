<script setup lang="ts">
import type { Resource } from '@panmi/shared'
import { formatBytes, formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  resource: Resource
  highlight: RegExp | null
  drive: string
  viewed: boolean
  unlocked: boolean
}>()
defineEmits<{ details: [id: string] }>()
</script>
<template>
  <article class="result" :class="{ viewed }">
    <h3>
      <button
        type="button"
        :id="'search-result-' + resource.id"
        class="result-title detail"
        :aria-label="'查看详情 · ' + resource.title"
        :title="resource.title"
        :data-resource="resource.id"
        @click="$emit('details', resource.id)"
      >
        <span class="title-lines">
          <template v-if="highlight">
            <template v-for="(part, index) in resource.title.split(highlight)" :key="index">
              <mark v-if="index % 2">{{ part }}</mark>
              <template v-else>{{ part }}</template>
            </template>
          </template>
          <template v-else>{{ resource.title }}</template>
        </span>
      </button>
    </h3>
    <div class="meta">
      <span class="disk" :data-drive="resource.type">{{ drive }}</span>
      <span v-if="resource.sizeBytes != null">{{ formatBytes(resource.sizeBytes) }}</span>
      <span v-if="resource.source" class="origin" :title="resource.source">
        <span>来源：</span>{{ resource.source }}
      </span>
      <time v-if="resource.publishedAt" :datetime="resource.publishedAt">
        {{ formatDate(resource.publishedAt) }}
      </time>
    </div>
    <small v-if="unlocked" class="actions">已解锁</small>
    <span v-else-if="viewed" class="actions seen" title="已查看" aria-label="已查看" role="img">
      <AppIcon name="check" :size="15" />
    </span>
    <AppIcon v-else class="actions" name="arrow" :size="16" aria-hidden="true" />
  </article>
</template>
