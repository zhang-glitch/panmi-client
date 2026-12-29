<script setup lang="ts">
import { watch } from 'vue'
import AppIcon from './AppIcon.vue'
const props = defineProps<{ error?: boolean }>()
const message = defineModel<string>({ required: true })
watch(
  message,
  (value, _, cleanup) => {
    if (!value) return
    const timer = setTimeout(() => (message.value = ''), props.error ? 4000 : 2400)
    cleanup(() => clearTimeout(timer))
  },
  { immediate: true },
)
</script>
<template>
  <div v-if="message" class="success-feedback" :role="error ? 'alert' : 'status'">
    <AppIcon :name="error ? 'info' : 'check'" :size="18" />
    {{ message }}
  </div>
</template>
<style scoped>
.success-feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  position: fixed;
  z-index: 2020;
  top: calc(86px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: 90vw;
  background: var(--surface);
  color: var(--ink);
  border: var(--edge);
  box-shadow: 0 6px 24px #142a4920;
  padding: 12px 18px;
  border-radius: 14px;
  font-size: 14px;
  pointer-events: none;
}
@media (max-width: 980px), (max-height: 660px) {
  .success-feedback {
    top: calc(16px + env(safe-area-inset-top));
    padding: 8px 12px;
    font-size: 13px;
  }
}
.success-feedback svg {
  color: var(--teal);
  flex: none;
}
.success-feedback[role='alert'] {
  z-index: 3000;
  overflow-wrap: anywhere;
}
.success-feedback[role='alert'] svg {
  color: var(--error);
}
</style>
