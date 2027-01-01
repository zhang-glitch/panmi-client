<script setup lang="ts">
import type { Resource } from '@panmi/shared'
import { formatBytes, formatDate } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  resource: Resource
  highlight: RegExp | null
  drive: string
  viewed: boolean
}>()
defineEmits<{ details: [id: string] }>()
</script>
<template>
  <article class="result" :class="{ viewed }">
    <a
      class="result-hit"
      :href="'/resource/' + encodeURIComponent(resource.id)"
      tabindex="-1"
      aria-hidden="true"
      @click.exact.prevent="$emit('details', resource.id)"
    ></a>
    <h3>
      <a
        :href="'/resource/' + encodeURIComponent(resource.id)"
        :id="'search-result-' + resource.id"
        class="result-title detail"
        :aria-label="'查看详情 · ' + resource.title"
        :title="resource.title"
        :data-resource="resource.id"
        @click.exact.prevent="$emit('details', resource.id)"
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
      </a>
    </h3>
    <div class="meta">
      <span class="disk" :class="'drive-' + resource.type" :data-drive="resource.type" :title="drive">
        {{ drive }}
      </span>
      <span v-if="resource.sizeBytes != null">{{ formatBytes(resource.sizeBytes) }}</span>
      <span v-if="resource.source" class="origin" :title="resource.source">
        {{ resource.source }}
      </span>
      <time v-if="resource.publishedAt" :datetime="resource.publishedAt">
        {{ formatDate(resource.publishedAt) }}
      </time>
    </div>
    <AppIcon class="entry-arrow" name="arrow" />
  </article>
</template>
