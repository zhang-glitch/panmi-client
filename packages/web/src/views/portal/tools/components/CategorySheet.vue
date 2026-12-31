<script setup lang="ts">
import { onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { categoryIcon } from '@/modules/tools/categoryIcon'
defineProps<{
  items: { code: string; label: string; count?: number }[]
  selected: string
}>()
const emit = defineEmits<{ choose: [code: string]; close: [] }>()
const title = useId()
const sheet = useTemplateRef<HTMLDialogElement>('sheet')
onMounted(() => sheet.value!.showModal())
onBeforeUnmount(() => sheet.value!.close())
</script>
<template>
  <Teleport to="body">
    <dialog
      ref="sheet"
      class="category-sheet"
      :aria-labelledby="title"
      @close="emit('close')"
      @click.self="emit('close')"
    >
      <div class="sheet-content">
        <header class="dialoghead">
          <h2 :id="title">选择分类</h2>
          <button type="button" class="plain" aria-label="关闭分类" @click="emit('close')">
            <AppIcon name="close" :size="18" />
          </button>
        </header>
        <div class="category-options">
          <button
            v-for="item in items"
            :key="item.code"
            type="button"
            :aria-pressed="selected === item.code"
            :autofocus="selected === item.code"
            :aria-label="item.label"
            :aria-description="item.count != null ? item.count + ' 个工具' : undefined"
            @click="emit('choose', item.code)"
          >
            <AppIcon class="symbol" :name="categoryIcon(item.code) || 'tools'" :size="21" />
            <span>{{ item.label }}</span>
            <small v-if="item.count != null">{{ item.count }} 个</small>
            <AppIcon v-if="selected === item.code" class="check" name="check" :size="16" />
          </button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>
<style scoped>
.category-sheet {
  position: fixed;
  inset: auto 0 0;
  margin: 0 auto;
  width: min(100%, 580px);
  max-width: none;
  padding: 0;
  border: 0;
  border-radius: 22px 22px 0 0;
}
.sheet-content {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: 82dvh;
  padding: 8px 12px calc(14px + env(safe-area-inset-bottom));
}
.dialoghead {
  margin: 0 8px 6px;
}
h2 {
  font-size: 18px;
}
.category-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px;
}
.category-options button {
  position: relative;
  flex-direction: column;
  gap: 3px;
  padding: 10px 4px;
  border-radius: 14px;
  background: var(--weak);
  font-size: var(--action-font-size);
  font-weight: 550;
  line-height: 1.45;
  white-space: normal;
  overflow-wrap: anywhere;
}
.category-options button:first-child {
  grid-column: 1/-1;
  flex-direction: row;
  justify-content: flex-start;
  padding: 0 16px;
  min-height: 46px;
  gap: 9px;
}
.category-options button:first-child .check {
  position: static;
  margin-left: auto;
}
.symbol {
  color: var(--accent);
  flex: none;
}
small {
  font-size: 12px;
  color: var(--muted);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.category-options button[aria-pressed='true'] {
  background: var(--tint);
  color: var(--accent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 42%, transparent);
}
.category-options button[aria-pressed='true'] small {
  color: inherit;
}
.check {
  position: absolute;
  top: 8px;
  right: 8px;
}
@media (max-width: 720px) {
  .category-options {
    gap: 6px;
  }
  .category-options button {
    padding-block: 6px;
    gap: 1px;
    font-size: var(--action-font-compact);
  }
  .category-options button:first-child {
    min-height: 44px;
  }
}
@media (max-width: 360px) {
  .sheet-content {
    padding-inline: 8px;
  }
}
@media (min-width: 520px) {
  .category-options {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: no-preference) {
  .category-sheet[open] {
    animation: slide-in 0.18s ease-out;
  }
  @keyframes slide-in {
    from {
      transform: translateY(32px);
      opacity: 0;
    }
  }
}
</style>
