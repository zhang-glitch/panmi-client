<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import type { Question } from './useFeaturedQuestions'
const props = defineProps<{ items: Question[]; highlight?: RegExp | null }>()
function parts(text: string) {
  return props.highlight ? text.split(props.highlight) : [text]
}
</script>
<template>
  <div class="questions">
    <details v-for="item in items" :key="item.title" :open="!!highlight">
      <summary>
        <span>
          <template v-for="(part, i) in parts(item.title)" :key="i">
            <mark v-if="i % 2">{{ part }}</mark>
            <template v-else>{{ part }}</template>
          </template>
        </span>
        <AppIcon name="plus" :size="18" />
      </summary>
      <p>
        <template v-for="(part, i) in parts(item.answer)" :key="i">
          <mark v-if="i % 2">{{ part }}</mark>
          <template v-else>{{ part }}</template>
        </template>
      </p>
      <div v-if="item.links || item.feedback" class="actions">
        <RouterLink v-for="link in item.links" :key="link.to" :to="link.to">
          {{ link.label }}
          <AppIcon name="arrow" :size="16" />
        </RouterLink>
        <a v-if="item.feedback" :href="item.feedback" target="_blank" rel="noopener noreferrer">
          联系站点
          <AppIcon name="jump" :size="14" />
        </a>
      </div>
    </details>
  </div>
</template>
<style scoped>
.questions {
  text-align: left;
  min-width: 0;
}
mark {
  color: var(--ink);
  background: color-mix(in srgb, #f5b72c 31%, transparent);
  border-radius: 3px;
}
details + details {
  border-top: 1px solid color-mix(in srgb, var(--secondary) 16%, transparent);
}
summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 55px;
  padding: 13px 0;
  font-weight: 600;
  color: var(--ink);
}
summary::-webkit-details-marker {
  display: none;
}
summary:hover,
details[open] summary {
  color: var(--accent);
}
summary svg {
  color: var(--accent);
  transition: transform 0.18s;
}
details[open] summary svg {
  transform: rotate(45deg);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 18px;
}
details a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: -12px 0 7px;
  min-height: 42px;
  font-size: 14px;
  font-weight: 600;
  color: var(--accent);
}
details a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
details p {
  text-wrap: pretty;
  font-size: 14px;
  color: var(--secondary);
  line-height: 1.8;
  margin: -2px 22px 17px 0;
}
@media (max-width: 720px) {
  summary {
    padding-block: 8px;
    min-height: 46px;
  }
  details a {
    min-height: 44px;
  }
}
@media (max-width: 560px) {
  summary {
    font-size: 14px;
    gap: 8px;
  }
  details p {
    margin-right: 0;
  }
}
</style>
