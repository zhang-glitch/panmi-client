<script setup lang="ts">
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
const trigger = ref<HTMLButtonElement>()
const choices = ref<HTMLElement>()
const draft = ref<string[]>([])
// 仅展开期间监听外部操作，切到详情时也要释放缓存页面上的监听。
watch(
  menu,
  (open, _, cleanup) => {
    if (!open) return
    const panel = choices.value!
    panel.querySelector('button')!.focus()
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
  menu.value = false
  trigger.value!.focus()
}
watch(
  () => props.query.type,
  () => (menu.value = false),
)
// 网盘多选先写入草稿，确认时才修改路由。Esc 关闭后丢弃草稿。
function toggleMenu() {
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
    <button id="diskBtn" ref="trigger" :aria-expanded="menu" @click="toggleMenu">
      网盘类型
      <AppIcon name="down" :size="15" />
    </button>
    <label>
      <select aria-label="时间范围" v-model="range">
        <option
          v-for="(name, key) in { all: '全部时间', day: '一天内', week: '一周内', month: '一月内' }"
          :key="key"
          :value="key"
        >
          {{ name }}
        </option>
      </select>
      <AppIcon name="down" :size="15" />
    </label>
    <label>
      <select aria-label="排序" v-model="sort">
        <option value="latest">最新</option>
        <option value="relevance">相关度</option>
      </select>
      <AppIcon name="down" :size="15" />
    </label>
    <div v-if="menu" id="diskMenu" ref="choices">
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
      <button @click="draft = []">清空</button>
      <button class="primary" @click="apply(draft)">确定</button>
    </div>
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
