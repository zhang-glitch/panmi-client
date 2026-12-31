<script setup lang="ts">
import { computed, onDeactivated, ref, useId } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ inheritAttrs: false })
type Value = string | number | boolean
const props = defineProps<{
  label: string
  value?: Value
  items: { value: Value; label: string }[]
  disabled?: boolean
}>()
const emit = defineEmits<{ choose: [value: Value] }>()
const selected = computed(() => props.items.find((item) => item.value === props.value))
const title = useId()
const dialog = ref<HTMLDialogElement>()
const open = ref(false)
function show() {
  open.value = true
  dialog.value!.showModal()
}
function close() {
  dialog.value?.close()
  open.value = false
}
function choose(value: Value) {
  close()
  if (value !== props.value) emit('choose', value)
}
// 搜索页使用 KeepAlive，离开时关闭顶层对话框，释放背景滚动。
onDeactivated(close)
</script>

<template>
  <button
    v-bind="$attrs"
    class="app-select mobile-picker"
    type="button"
    :disabled="disabled"
    :aria-label="selected ? label + '，' + selected.label : label"
    aria-haspopup="dialog"
    :aria-expanded="open"
    @click="show"
  >
    <slot name="prefix" />
    <span>{{ selected?.label }}</span>
    <AppIcon name="down" :size="16" />
  </button>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="picker-sheet"
      :aria-labelledby="title"
      @close="open = false"
      @click.self="close"
    >
      <div class="picker-content">
        <header>
          <h2 :id="title">{{ label }}</h2>
          <button type="button" class="plain" aria-label="关闭" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </header>
        <div class="picker-options">
          <button
            v-for="item in items"
            :key="String(item.value)"
            type="button"
            :data-value="item.value"
            :autofocus="item.value === value"
            :aria-pressed="item.value === value"
            @click="choose(item.value)"
          >
            {{ item.label }}
            <AppIcon v-if="item.value === value" name="check" :size="20" />
          </button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.mobile-picker {
  gap: var(--action-icon-gap);
  min-width: 0;
  border-radius: 10px;
  min-height: 44px;
  font-size: var(--action-font-size);
}
.mobile-picker span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.mobile-picker[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.picker-sheet {
  position: fixed;
  inset: auto 0 0;
  margin: 0;
  width: 100%;
  max-width: none;
  padding: 0;
  border: 0;
  border-radius: 22px 22px 0 0;
}
.picker-content {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-height: 80dvh;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
}
header,
.picker-options button {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
header {
  padding: 2px 0 8px 8px;
}
h2 {
  font-size: 17px;
}
header button {
  color: var(--muted);
  width: 44px;
  height: 44px;
}
.picker-options {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px;
}
.picker-options button {
  width: 100%;
  min-height: 50px;
  border-radius: 12px;
  padding: 0 16px;
  font-size: 16px;
}
.picker-options button[aria-pressed='true'] {
  background: var(--tint);
  color: var(--accent);
  font-weight: 600;
}
@media (max-width: 720px) {
  .picker-content {
    padding: 4px 12px calc(8px + env(safe-area-inset-bottom));
  }
  header {
    padding: 0 0 4px 6px;
  }
  .picker-options button {
    min-height: 44px;
    padding: 4px 12px;
    font-size: 14px;
    border-radius: 9px;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .picker-options button svg {
    flex: none;
  }
}
</style>
