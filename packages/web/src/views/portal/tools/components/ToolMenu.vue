<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import type { LibraryAction } from '../composables/useLibrary'

defineProps<{ name: string; disabled: boolean; busy: boolean }>()
defineEmits<{ select: [action: LibraryAction] }>()
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const dropdown = useTemplateRef<InstanceType<typeof ElDropdown>>('dropdown')
const ready = ref(false)
const expanded = ref(false)

// 保留同一个按钮及其焦点，第一次打开后由组件接管点击、键盘和关闭操作。
async function prepare(event: Event) {
  if (ready.value) return
  event.preventDefault()
  ready.value = true
  await nextTick()
  if (trigger.value?.isConnected && !trigger.value.disabled) dropdown.value?.handleOpen()
}

function closeMenu() {
  dropdown.value?.handleClose()
  trigger.value?.focus({ preventScroll: true })
}
</script>

<template>
  <span class="tool-menu">
    <button
      ref="trigger"
      type="button"
      class="menu-trigger"
      title="管理工具"
      :disabled
      :aria-busy="busy"
      :aria-label="'管理工具 ' + name"
      aria-haspopup="menu"
      :aria-expanded="expanded"
      @click="prepare"
      @keydown.down="prepare"
      @keydown.esc="closeMenu"
    >
      <AppIcon name="more" :size="20" />
    </button>
    <ElDropdown
      v-if="ready && trigger"
      ref="dropdown"
      virtual-triggering
      :virtual-ref="trigger"
      trigger="click"
      :persistent="false"
      :show-arrow="false"
      placement="bottom-end"
      popper-class="tool-options"
      @visible-change="expanded = $event"
    >
      <template #dropdown>
        <ElDropdownMenu @keydown.esc="closeMenu">
          <ElDropdownItem @click="$emit('select', 'edit')">
            <AppIcon name="edit" :size="16" />
            编辑工具
          </ElDropdownItem>
          <ElDropdownItem class="danger-text" @click="$emit('select', 'hide')">
            <AppIcon name="eyeOff" :size="16" />
            隐藏工具
          </ElDropdownItem>
          <ElDropdownItem divided class="danger-text" @click="$emit('select', 'delete')">
            <AppIcon name="trash" :size="16" />
            删除工具
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
  </span>
</template>

<style scoped>
.tool-menu {
  display: inline-flex;
}
.menu-trigger svg {
  stroke-width: 3.6;
}
.menu-trigger[aria-busy='true'] {
  cursor: progress;
}
</style>
