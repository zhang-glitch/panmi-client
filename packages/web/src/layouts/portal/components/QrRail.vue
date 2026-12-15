<script setup lang="ts">
import { computed, watch } from 'vue'
import type { PublicQrEntry } from '@panmi/shared'
import AppIcon from '@/components/AppIcon.vue'
import QrPreview from '@/modules/site/QrPreview.vue'
import { useQrRail } from '../composables/useQrRail'
const props = defineProps<{ codes: PublicQrEntry[] }>()
const { host, active, selected, stop, close, hover, leave, toggle, select } = useQrRail()
watch(() => props.codes, close)
const triggers = computed(() => {
  const items = props.codes.slice(0, 2).map((row) => ({ label: row.shortName, icon: String(row.type) }))
  if (props.codes.length > 2) items.push({ label: '更多', icon: 'more' })
  return items
})
const current = computed(() => props.codes[selected.value])
</script>
<template>
  <aside ref="host" class="qr-rail" aria-label="扫码关注" @mouseenter="stop()" @mouseleave="leave">
    <button
      v-for="(item, i) in triggers"
      :key="i"
      class="qr-trigger"
      :aria-expanded="active === i"
      @mouseenter="hover(i)"
      @click="toggle(i)"
    >
      <AppIcon :name="item.icon" :size="20" />
      {{ item.label }}
    </button>
    <div class="qr-popup" v-if="active >= 0" @mouseenter="stop()">
      <template v-if="current">
        <button v-if="active === 2" class="link" @click="select(-1)">返回列表</button>
        <QrPreview :name="current.name" :description="current.description" :src="current.imageUrl" />
      </template>
      <template v-else>
        <h3>更多二维码</h3>
        <button
          class="qr-choice"
          v-for="(row, i) in codes.slice(2)"
          :key="row.id"
          @click="select(i + 2)"
        >
          {{ row.name }}
        </button>
      </template>
    </div>
  </aside>
</template>
<style scoped>
.qr-rail,
.qr-popup {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  padding: 5px;
  background: var(--surface);
  box-shadow: var(--soft);
  border: var(--edge);
  border-radius: 22px;
  z-index: 7;
}
.qr-rail {
  right: 20px;
}
.qr-trigger {
  width: 54px;
  white-space: normal;
  overflow-wrap: anywhere;
  min-height: 64px;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 6px;
  font-size: 12px;
  border-radius: 17px;
  color: var(--secondary);
}
.qr-trigger[aria-expanded='true'],
.qr-choice:hover {
  background: var(--tint);
  color: var(--accent);
}
.qr-popup {
  position: absolute;
  right: calc(100% + 10px);
  width: 224px;
  padding: 18px;
  max-height: calc(100dvh - 170px);
  overflow: auto;
  overscroll-behavior: contain;
  text-align: center;
}
.qr-popup .link {
  display: block;
  margin-bottom: 10px;
}
.qr-choice {
  width: 100%;
  min-height: 44px;
  border-radius: 12px;
  text-align: left;
  padding: 8px;
  white-space: normal;
  overflow-wrap: anywhere;
}
@media (max-width: 1279px) {
  .qr-rail {
    right: 6px;
    padding: 3px;
  }
  .qr-trigger {
    width: 46px;
    min-height: 56px;
    font-size: 11px;
  }
}
</style>
