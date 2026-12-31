<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { useLoadingRoom } from './useLoadingRoom'

const props = defineProps<{
  message: string
  retryLabel?: string
  disabled?: boolean
  notice?: boolean
  fill?: boolean
  standalone?: boolean
}>()
const emit = defineEmits<{ retry: [] }>()
const scope = useLoadingRoom(() => props.fill, true, props.standalone)
function retry() {
  if (!props.standalone) scope?.retryConfig()
  emit('retry')
}
</script>

<template>
  <div ref="root" class="retry-note" :class="{ 'fill-retry': fill }">
    <span :role="notice ? 'status' : 'alert'">{{ message.replace(/，请(?:稍后)?重试$/, '') }}</span>
    <button type="button" class="quiet page-retry" :disabled="disabled" @click="retry">
      <AppIcon name="retry" :size="16" />
      <span>{{ retryLabel || '重试' }}</span>
    </button>
    <slot />
  </div>
</template>
