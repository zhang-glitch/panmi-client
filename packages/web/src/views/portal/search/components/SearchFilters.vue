<script setup lang="ts">
import AppSelect from '@/components/AppSelect.vue'
import { computed, ref, watch, onDeactivated, onScopeDispose } from 'vue'
import type { SearchQuery } from '@/api/search'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ query: SearchQuery }>()
const emit = defineEmits<{ change: [patch: Partial<SearchQuery>] }>()
const site = useSiteStore()
// 桌面快捷入口遵循站点配置顺序，其余类型仍可在完整列表中批量选择。
const desktop = window.matchMedia?.('(min-width: 721px)')
const wide = window.matchMedia?.('(min-width: 960px)')
const quickLimit = ref(0)
function updateLayout() {
  quickLimit.value = desktop?.matches ? (wide?.matches ? 4 : 2) : 0
}
updateLayout()
for (const media of [desktop, wide]) {
  media?.addEventListener?.('change', updateLayout)
  onScopeDispose(() => media?.removeEventListener?.('change', updateLayout))
}
const shortcuts = computed(() => site.drives.slice(0, quickLimit.value))
const extraDrives = computed(() =>
  props.query.type
    .filter((code) => !shortcuts.value.some((drive) => drive.code === code))
    .map((code) => site.driveLabel(code)),
)
const range = computed({
  get: () => props.query.range,
  set: (range: SearchQuery['range']) => emit('change', { range }),
})
const sort = computed({
  get: () => props.query.sort,
  set: (sort: SearchQuery['sort']) => emit('change', { sort }),
})
const expanded = ref(false)
const chosen = ref<HTMLElement>()
const visible = ref(Infinity)
const overflowing = ref(false)
const menu = ref(false)
const mobile = ref(false)
watch(
  () => !!quickLimit.value,
  () => {
    menu.value = false
  },
)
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

watch(
  [chosen, () => props.query.type],
  ([row], _, cleanup) => {
    expanded.value = false
    if (!row || typeof ResizeObserver === 'undefined') return
    function measure() {
      if (!row?.clientWidth) return
      const chips = Array.from(row.children) as HTMLElement[]
      visible.value = chips.filter((chip) => chip.offsetTop === chips[0].offsetTop).length
      const width = chips.reduce((n, item) => n + item.getBoundingClientRect().width + 6, 0)
      // 以不包含展开按钮的可用宽度判断，避免出现按钮后反复重排。
      const parent = row.parentElement!
      overflowing.value = width > parent.clientWidth - parent.lastElementChild!.clientWidth - 6
      if (!overflowing.value) expanded.value = false
    }
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    observer.observe(row.parentElement!)
    for (const chip of row.children) observer.observe(chip)
    cleanup(() => observer.disconnect())
    measure()
  },
  { flush: 'post' },
)

watch(expanded, (open) => {
  if (!open && chosen.value) chosen.value.scrollTop = 0
})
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

function toggled(types: string[], code: string) {
  return types.includes(code) ? types.filter((item) => item !== code) : [...types, code]
}
function toggleDrive(code: string) {
  draft.value = toggled(draft.value, code)
}

function apply(type: string[]) {
  closeMenu()
  emit('change', { type })
}
</script>
<template>
  <div class="search-toolbar">
    <slot />
    <div class="filters" @keydown.esc="closeMenu">
      <div v-if="shortcuts.length" class="drive-shortcuts" role="group" aria-label="网盘快捷筛选">
        <button :aria-pressed="!query.type.length" @click="query.type.length && apply([])">全部</button>
        <button
          v-for="drive in shortcuts"
          :key="drive.code"
          :data-drive="drive.code"
          :aria-pressed="query.type.includes(drive.code)"
          :title="drive.label"
          @click="apply(toggled(query.type, drive.code))"
        >
          <AppIcon :name="query.type.includes(drive.code) ? 'check' : 'cloud'" :size="16" />
          <span>{{ drive.label }}</span>
        </button>
      </div>
      <button
        id="diskBtn"
        :class="{ 'has-selection': extraDrives.length }"
        :title="shortcuts.length && extraDrives.length ? extraDrives.join('、') : undefined"
        ref="trigger"
        :aria-controls="menu ? 'diskMenu' : undefined"
        :aria-expanded="menu"
        @click="toggleMenu"
      >
        <template v-if="shortcuts.length">
          <span class="more-label">{{ extraDrives[0] || '更多' }}</span>
          <span v-if="extraDrives.length > 1">+{{ extraDrives.length - 1 }}</span>
          <span class="visually-hidden">网盘类型</span>
        </template>
        <template v-else>
          网盘类型
          <span class="filter-count" v-if="query.type.length">{{ query.type.length }}</span>
        </template>
        <AppIcon name="down" :size="15" />
      </button>
      <AppSelect
        aria-label="时间范围"
        v-model="range"
        :class="{ 'has-selection': range !== 'all' }"
        :options="{ all: '全部时间', day: '一天内', week: '一周内', month: '一月内' }"
      />

      <AppSelect
        aria-label="排序"
        v-model="sort"
        :class="{ 'has-selection': sort !== 'latest' }"
        :options="{ latest: '最新', relevance: '相关度' }"
      />

      <button
        v-if="quickLimit && (range !== 'all' || sort !== 'latest')"
        class="reset-filters"
        title="恢复全部网盘、全部时间和最新排序"
        aria-label="重置网盘、时间和排序"
        @click="emit('change', { type: [], range: 'all', sort: 'latest' })"
      >
        重置
      </button>
      <slot v-if="!quickLimit" name="actions" :inline="true" />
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
            <strong>
              网盘类型
              <span class="drive-count">
                {{ draft.length ? '已选 ' + draft.length + ' 项' : '可多选' }}
              </span>
            </strong>
            <button
              class="clear-drives link"
              :disabled="!draft.length"
              type="button"
              @click="draft = []"
            >
              清空
            </button>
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
    <slot name="pending" />
    <div v-if="!shortcuts.length && query.type.length" class="selected-drives">
      <div ref="chosen" id="chosen" :class="{ expanded }">
        <button
          v-for="(code, i) in query.type"
          :inert="!expanded && i >= visible"
          :key="code"
          :aria-label="'移除' + site.driveLabel(code)"
          @click="apply(query.type.filter((value) => value !== code))"
        >
          <span>{{ site.driveLabel(code) }}</span>
          <AppIcon name="close" :size="13" />
        </button>
      </div>
      <button
        class="link"
        v-if="overflowing"
        aria-controls="chosen"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : '展开' }}
      </button>
      <button class="link" aria-label="清空已选网盘" @click="apply([])">清空</button>
    </div>
  </div>
  <!-- 桌面回顶独立于吸顶筛选栏，出现时不挤动排序和快捷网盘。 -->
  <slot v-if="quickLimit" name="actions" :inline="false" />
</template>
