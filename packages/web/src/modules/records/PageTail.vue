<script setup lang="ts">
import { useTemplateRef } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useAutoPage } from './useAutoPage'

const props = defineProps<{
  cursor: string
  loading: boolean
  error: string
  paused?: boolean
}>()
const emit = defineEmits<{ next: [] }>()
const automatic = typeof IntersectionObserver !== 'undefined'
// 每次续页期间卸载观察点。返回的记录不满一屏时，新观察点会继续触发。
useAutoPage(
  useTemplateRef('trigger'),
  () => emit('next'),
  () => !!props.paused,
)
</script>
<template>
  <div class="page-tail" role="status">
    <BrandLoading v-if="loading" compact>加载中…</BrandLoading>
    <div v-else-if="error" class="retry-note">
      <span role="alert">{{ error }}</span>
      <button type="button" class="quiet" :disabled="paused" @click="emit('next')">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <template v-else-if="cursor">
      <span v-if="automatic" ref="trigger" class="page-trigger" aria-hidden="true"></span>
      <button v-else type="button" class="quiet" :disabled="paused" @click="emit('next')">
        加载更多
      </button>
    </template>
    <span v-else class="page-finished">没有更多了</span>
  </div>
</template>
