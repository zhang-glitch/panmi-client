<script setup lang="ts">
import { ref, watch } from 'vue'
import type { PublicQrEntry } from '@panmi/shared'
import AppIcon from '@/components/AppIcon.vue'
import QrPreview from '@/modules/site/QrPreview.vue'
const props = defineProps<{ codes: PublicQrEntry[] }>()
const dialog = ref<HTMLDialogElement>()
const index = ref(0)
const open = ref(false)
watch(
  () => props.codes,
  () => (index.value = 0),
)
function show() {
  open.value = true
  dialog.value!.showModal()
}
</script>
<template>
  <button @click="show">扫码关注</button>
  <dialog ref="dialog" class="qr-sheet" aria-label="扫码关注" @close="open = false">
    <div class="dialoghead">
      <h2>扫码关注</h2>
      <button class="plain" aria-label="关闭" @click="dialog!.close()"><AppIcon name="close" /></button>
    </div>
    <template v-if="open">
      <div v-if="codes.length > 1" class="qr-options">
        <button
          v-for="(row, i) in codes"
          :key="row.id"
          :aria-pressed="index === i"
          class="chip"
          @click="index = i"
        >
          {{ row.shortName }}
        </button>
      </div>
      <QrPreview
        :name="codes[index].name"
        :src="codes[index].imageUrl"
        :description="codes[index].description"
      />
    </template>
  </dialog>
</template>
<style scoped>
dialog.qr-sheet {
  inset: auto 0 0;
  margin: 0 auto;
  width: 100%;
  max-width: 100%;
  max-height: 88dvh;
  border-radius: 22px 22px 0 0;
  padding: 20px 20px calc(26px + env(safe-area-inset-bottom));
  overscroll-behavior: contain;
}
.qr-options {
  display: flex;
  gap: 6px;
  overflow: auto;
  padding: 4px 0;
  margin: 10px 0 16px;
}
.qr-options button {
  flex: none;
  min-height: 42px;
  padding: 0 12px;
}
.qr-options button[aria-pressed='true'] {
  background: var(--tint);
  color: var(--accent);
}
:global(body:has(.qr-sheet[open])) {
  overflow: hidden;
}
</style>
