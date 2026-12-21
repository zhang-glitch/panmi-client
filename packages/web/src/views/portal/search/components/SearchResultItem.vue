<script setup lang="ts">
import type { Resource } from '@panmi/shared'
import { formatBytes, formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  resource: Resource
  keyword: string
  drive: string
  viewed: boolean
  unlocked: boolean
}>()
defineEmits<{ details: [id: string, title: boolean] }>()
</script>
<template>
  <article class="result" :class="{ viewed }">
    <div class="itemtext">
      <h3>
        <button
          type="button"
          class="result-title detail"
          :aria-label="'查看详情 · ' + resource.title"
          :title="resource.title"
          :data-resource="resource.id"
          @click="$emit('details', resource.id, true)"
        >
          <span class="title-lines">
            <template v-if="keyword">
              <template v-for="(part, index) in resource.title.split(keyword)" :key="index">
                <mark v-if="index">{{ keyword }}</mark>
                <span>{{ part }}</span>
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
          来源：{{ resource.source }}
        </span>
        <time v-if="resource.publishedAt" :datetime="resource.publishedAt">
          {{ formatDate(resource.publishedAt) }}
        </time>
      </div>
    </div>
    <div class="actions">
      <small v-if="unlocked">已解锁</small>
      <span v-else-if="viewed" class="seen" title="已查看" aria-label="已查看" role="img">
        <AppIcon name="check" :size="15" />
      </span>
      <AppIcon v-else name="arrow" :size="16" aria-hidden="true" />
    </div>
  </article>
</template>
