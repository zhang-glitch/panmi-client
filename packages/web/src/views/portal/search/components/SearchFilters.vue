<script setup lang="ts">
import AppSelect from '@/components/AppSelect.vue'
import { computed, ref, watch, onDeactivated } from 'vue'
import type { SearchQuery } from '@/api/search'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ query: SearchQuery }>()
const emit = defineEmits<{ change: [patch: Partial<SearchQuery>] }>()
const site = useSiteStore()
const range = computed({
  get: () => props.query.range,
  set: (range: SearchQuery['range']) => emit('change', { range }),
})
const sort = computed({
  get: () => props.query.sort,
  set: (sort: SearchQuery['sort']) => emit('change', { sort }),
})
const menu = ref(false)
const mobile = ref(false)
const trigger = ref<HTMLButtonElement>()
const choices = ref<HTMLElement>()
const draft = ref<string[]>([])
// 仅展开期间监听外部操作，切到详情时也要释放缓存页面上的监听。
watch(
  menu,
  (open, _, cleanup) => {
    if (!open) return
    const panel = choices.value!
    if (panel instanceof HTMLDialogElement) panel.showModal()
    const first =
      panel.querySelector<HTMLElement>('.disk-chip') ?? panel.querySelector<HTMLElement>('.clear-drives')
    first?.focus()
    if (mobile.value) {
      cleanup(() => (panel as HTMLDialogElement).close())
      return
    }
    function outside(event: Event) {
      const target = event.target as Node
      if (!panel.contains(target) && !trigger.value!.contains(target)) menu.value = false
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    cleanup(() => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    })
  },
  { flush: 'post' },
)
onDeactivated(() => (menu.value = false))

function closeMenu() {
  if (!menu.value) return
  // 先解除原生模态框对外部元素的焦点限制，再还焦。
  if (choices.value instanceof HTMLDialogElement) choices.value.close()
  menu.value = false
  trigger.value?.focus({ preventScroll: true })
}
watch(
  () => props.query.type,
  () => (menu.value = false),
)
// 网盘多选先写入草稿，确认时才修改路由。Esc 关闭后丢弃草稿。
function toggleMenu() {
  mobile.value = window.matchMedia?.('(max-width: 720px)').matches ?? false
  draft.value = [...props.query.type]
  menu.value = !menu.value
}

function toggleDrive(code: string) {
  draft.value = draft.value.includes(code)
    ? draft.value.filter((item) => item !== code)
    : [...draft.value, code]
}

function apply(type: string[]) {
  closeMenu()
  emit('change', { type })
}
</script>
<template>
  <div class="filters" @keydown.esc="closeMenu">
    <button
      id="diskBtn"
      ref="trigger"
      :aria-controls="menu ? 'diskMenu' : undefined"
      :aria-expanded="menu"
      @click="toggleMenu"
    >
      网盘类型
      <AppIcon name="down" :size="15" />
    </button>
    <AppSelect
      aria-label="时间范围"
      v-model="range"
      :options="{ all: '全部时间', day: '一天内', week: '一周内', month: '一月内' }"
    />

    <AppSelect aria-label="排序" v-model="sort" :options="{ latest: '最新', relevance: '相关度' }" />

    <component
      :is="mobile ? 'dialog' : 'div'"
      v-if="menu"
      id="diskMenu"
      ref="choices"
      aria-label="网盘类型"
      @cancel.prevent="closeMenu"
      @click.self="closeMenu"
    >
      <div class="drive-panel">
        <header>
          <strong>网盘类型</strong>
          <button class="clear-drives link" type="button" @click="draft = []">清空</button>
        </header>
        <div class="drive-list">
          <button
            v-for="drive in site.drives"
            :key="drive.code"
            class="disk-chip"
            :class="{ active: draft.includes(drive.code) }"
            :aria-pressed="draft.includes(drive.code)"
            @click="toggleDrive(drive.code)"
          >
            {{ drive.label }}
          </button>
        </div>
        <footer>
          <button class="quiet" @click="closeMenu">取消</button>
          <button class="primary" @click="apply(draft)">确定</button>
        </footer>
      </div>
    </component>
  </div>
  <div id="chosen">
    <button
      v-for="code in query.type"
      :key="code"
      @click="apply(query.type.filter((value) => value !== code))"
    >
      {{ site.driveLabel(code) }} ×
    </button>
  </div>
</template>
