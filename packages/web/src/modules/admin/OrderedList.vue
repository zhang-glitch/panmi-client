<script setup lang="ts" generic="T extends { order: number }">
import AppSelect from '@/components/AppSelect.vue'
import { ref, nextTick, computed } from 'vue'
const props = defineProps<{ items: T[]; identify: (row: T) => string; disabled?: boolean }>()
const emit = defineEmits<{ change: [items: T[]] }>()
const positions = computed(() => props.items.map((_, value) => ({ value, label: String(value + 1) })))
const host = ref<HTMLElement>()
const drag = ref(-1)
const destination = ref(-1)
const moved = ref('')
function cancel() {
  drag.value = destination.value = -1
}
function preview(event: PointerEvent) {
  if (drag.value < 0) return
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.ordered-item')
  destination.value =
    target && host.value!.contains(target) ? Number(target.getAttribute('data-index')) : -1
}
// 手柄以外仍可滚动。键盘、指针与选序号最终都提交同一份连续顺序。
function move(from: number, to: number) {
  if (to === from || to < 0 || to >= props.items.length) return
  moved.value = props.identify(props.items[from])
  const list = props.items.slice()
  list.splice(to, 0, ...list.splice(from, 1))
  emit(
    'change',
    list.map((item, i) => ({ ...item, order: i + 1 })),
  )
  // 排序后父页可能已经切换或移除该行。
  nextTick(() => host.value?.querySelectorAll<HTMLButtonElement>('.handle')[to]?.focus())
}
function start(event: PointerEvent, index: number) {
  const handle = event.currentTarget as HTMLElement
  handle.focus()
  handle.setPointerCapture(event.pointerId)
  drag.value = index
}
function drop(event: PointerEvent) {
  if (drag.value < 0) return
  preview(event)
  move(drag.value, destination.value)
  cancel()
}
</script>
<template>
  <div ref="host">
    <p class="hint" v-if="disabled">清空筛选后可排序</p>
    <div
      v-for="(row, i) in items"
      :key="identify(row)"
      class="ordered-item"
      :data-index="i"
      :class="{ dragging: drag === i, destination: destination === i, moved: moved === identify(row) }"
      @animationend.self="moved = ''"
    >
      <button
        type="button"
        class="handle"
        :disabled
        :aria-label="'移动 ' + identify(row)"
        title="拖动或用方向键、Home、End 移动，Esc 取消拖动"
        @keydown.home.prevent="move(i, 0)"
        @keydown.end.prevent="move(i, items.length - 1)"
        @keydown.esc.prevent="cancel"
        @pointermove="preview"
        @keydown.up.prevent="move(i, i - 1)"
        @keydown.down.prevent="move(i, i + 1)"
        @pointerdown="start($event, i)"
        @pointerup="drop"
        @pointercancel="cancel"
      >
        ⠿
      </button>
      <!-- 每行都能选序号，仅在展开时挂载菜单，避免 20 行预先挂载 400 个选项。 -->
      <AppSelect
        :persistent="false"
        :aria-label="'序号 ' + identify(row)"
        :disabled
        :model-value="i"
        @change="move(i, Number($event))"
        :options="positions"
      />
      <slot :row :index="i" />
    </div>
  </div>
</template>
<style scoped>
.ordered-item {
  display: flex;
  align-items: center;
  gap: 10px;
  border-top: var(--edge);
  padding: 12px 0;
}
.handle {
  touch-action: none;
  cursor: grab;
  font-size: 23px;
  color: var(--muted);
  width: 26px;
  min-height: var(--control-height);
}
@keyframes order-applied {
  from {
    background-color: var(--tint);
  }
  to {
    background-color: transparent;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .ordered-item.moved:not(.dragging) {
    animation: order-applied 900ms var(--ease-out);
  }
}
.destination {
  box-shadow: inset 0 2px var(--accent);
}
.dragging {
  background: var(--tint);
}
.ordered-item > .app-select {
  width: 63px;
  flex-shrink: 0;
}
@media (max-width: 680px) {
  .ordered-item {
    gap: 5px;
  }
  .ordered-item > .app-select {
    width: 47px;
    flex-shrink: 0;
  }
}
.ordered-item :deep(.el-select__wrapper) {
  padding: 4px;
  gap: 1px;
}
</style>
