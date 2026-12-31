<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { closeSiteDialog } from './closeSiteDialog'
import AppIcon from '@/components/AppIcon.vue'
defineProps<{ title: string }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value!.showModal())

function close() {
  return closeSiteDialog(dialog.value)
}
</script>

<template>
  <dialog
    ref="dialog"
    class="site-dialog"
    :aria-label="title"
    @close="$emit('close')"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="site-content">
      <div class="dialoghead">
        <h2>{{ title }}</h2>
        <button class="plain" type="button" aria-label="关闭" @click="close">
          <AppIcon name="close" />
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
<style scoped>
.site-dialog {
  padding: 0;
  width: min(500px, 92vw);
  border-radius: 22px;
  overscroll-behavior: contain;
  text-align: left;
  font-size: 15px;
}
.site-content {
  padding: 0 clamp(16px, 4vw, 26px) 22px;
}
.dialoghead {
  position: sticky;
  z-index: 1;
  top: 0;
  padding: 14px 0 10px;
  background: var(--surface);
  margin-bottom: 0;
}
.dialoghead h2 {
  font-size: 20px;
}
@media (max-width: 720px) {
  dialog.site-dialog.site-dialog {
    width: 100%;
    max-width: 540px;
    margin: auto auto 0;
    max-height: 90dvh;
    border-radius: 22px 22px 0 0;
    border: 0;
  }
  .site-content {
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
  }
  .dialoghead button {
    height: 44px;
    width: 44px;
  }
  .dialoghead h2 {
    font-size: 18px;
  }
}
</style>
