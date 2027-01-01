<script setup lang="ts">
import AppSelect from '@/components/AppSelect.vue'
import { computed, ref, watch, onDeactivated, onScopeDispose } from 'vue'
import type { SearchQuery } from '@/api/search'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{
  query: SearchQuery
  typeCounts?: Record<string, number>
  total?: number
  partial?: boolean
  filtering?: boolean
}>()
const emit = defineEmits<{ change: [patch: Partial<SearchQuery>] }>()
const site = useSiteStore()
// 桌面快捷入口遵循站点配置顺序，其余类型在更多面板单选。
const desktop = window.matchMedia?.('(min-width: 721px)')
const wide = window.matchMedia?.('(min-width: 960px)')
const short = window.matchMedia?.('(max-height: 460px)')
const separateNotice = ref(false)
const quickLimit = ref(0)
function updateLayout() {
  separateNotice.value = !!short?.matches
  quickLimit.value = desktop?.matches ? (wide?.matches ? 6 : 4) : 0
}
updateLayout()
for (const media of [desktop, wide, short]) {
  media?.addEventListener?.('change', updateLayout)
  onScopeDispose(() => media?.removeEventListener?.('change', updateLayout))
}
const shortcuts = computed(() =>
  quickLimit.value ? site.drives.slice(0, quickLimit.value) : site.drives,
)
const allCount = computed(
  () => props.typeCounts && Object.values(props.typeCounts).reduce((sum, n) => sum + n, 0),
)
const rail = ref<HTMLElement>()
// 切换网盘和首次显示数字时校正位置。后续只更新数量，保留用户手动横滑的位置。
watch(
  [() => props.query.type, shortcuts, () => !!props.typeCounts],
  () => {
    const el = rail.value!
    if (quickLimit.value) return
    const all = el.querySelector('button')!
    const selected = el.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (!selected) return
    if (selected === all) {
      el.scrollLeft = 0
      return
    }
    // 「全部」在手机上固定于左侧，横移时必须把它占用的宽度扣掉。
    const x = selected.offsetLeft
    const start = el.scrollLeft + all.offsetWidth
    const width = el.clientWidth - all.offsetWidth - 14
    if (x < start || x + selected.offsetWidth > start + width)
      el.scrollLeft = x - all.offsetWidth - Math.max(0, (width - selected.offsetWidth) / 2)
  },
  { flush: 'post' },
)
const extraDrive = computed(() => {
  const code = props.query.type[0]
  return code && !shortcuts.value.some((drive) => drive.code === code) ? site.driveLabel(code) : ''
})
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
watch(
  () => !!quickLimit.value,
  () => {
    menu.value = false
  },
)
const trigger = ref<HTMLButtonElement>()
const choices = ref<HTMLElement>()
// 仅展开期间监听外部操作，切到详情时也要释放缓存页面上的监听。
watch(
  menu,
  (open, _, cleanup) => {
    if (!open) return
    const panel = choices.value!
    if (panel instanceof HTMLDialogElement) panel.showModal()
    const active =
      panel.querySelector<HTMLElement>('.disk-chip.active') ??
      panel.querySelector<HTMLElement>('.disk-chip')!
    active.focus()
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
// 面板与快捷栏使用相同的单选状态，点选立即生效。
function toggleMenu() {
  mobile.value = window.matchMedia?.('(max-width: 720px)').matches ?? false
  menu.value = !menu.value
}

function apply(code: string) {
  closeMenu()
  emit('change', { type: code ? [code] : [] })
}
</script>
<template>
  <div class="search-toolbar">
    <slot />
    <div class="filters" @keydown.esc="closeMenu">
      <div ref="rail" class="drive-shortcuts" role="group" aria-label="网盘快捷筛选">
        <button :aria-pressed="!query.type.length" @click="query.type.length && apply('')">
          <span>全部</span>
          <small v-if="allCount != null">{{ allCount }}</small>
        </button>
        <button
          v-for="drive in shortcuts"
          :key="drive.code"
          :data-drive="drive.code"
          :class="['drive-' + drive.code, { empty: typeCounts && !typeCounts[drive.code] }]"
          :aria-label="drive.label"
          :aria-pressed="query.type.includes(drive.code)"
          :title="drive.label"
          @click="apply(drive.code)"
        >
          <AppIcon name="cloud" :size="16" />
          <span>{{ quickLimit ? drive.label : drive.label.replace(/(.+)(网盘|云盘)$/, '$1') }}</span>
          <small v-if="typeCounts">{{ typeCounts[drive.code] ?? 0 }}</small>
        </button>
      </div>
      <button
        id="diskBtn"
        :class="{ 'has-selection': quickLimit && extraDrive }"
        :title="extraDrive || undefined"
        ref="trigger"
        :aria-controls="menu ? 'diskMenu' : undefined"
        :aria-expanded="menu"
        @click="toggleMenu"
      >
        <span v-if="quickLimit" class="more-label">{{ extraDrive || '更多' }}</span>
        <span class="visually-hidden">网盘类型</span>
        <AppIcon name="down" :size="16" />
      </button>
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
            <button type="button" aria-label="关闭" @click="closeMenu">
              <AppIcon name="close" :size="18" />
            </button>
          </header>
          <div class="drive-list choice-options">
            <button
              v-for="drive in [{ code: '', label: '全部' }, ...site.drives]"
              :key="drive.code"
              class="disk-chip"
              :class="{
                active: (query.type[0] || '') === drive.code,
                empty: drive.code && typeCounts && !typeCounts[drive.code],
              }"
              :aria-pressed="(query.type[0] || '') === drive.code"
              @click="apply(drive.code)"
            >
              <span>{{ drive.label }}</span>
              <small v-if="typeCounts">
                {{ drive.code ? (typeCounts[drive.code] ?? 0) : allCount }}
              </small>
            </button>
          </div>
        </div>
      </component>
    </div>
    <slot v-if="!separateNotice" name="renew" />
    <slot name="pending" />
  </div>
  <div class="filters result-options">
    <span class="result-count" role="status">
      <template v-if="filtering">筛选中…</template>
      <template v-else-if="total != null">
        {{ partial ? '已找到' : '共' }}
        <b>{{ total }}</b>
        条
      </template>
      <template v-else>搜索结果</template>
    </span>
    <AppSelect
      mobile-sheet
      mobile-list
      aria-label="时间范围"
      v-model="range"
      :class="{ 'has-selection': range !== 'all' }"
      :options="{ all: '全部时间', day: '一天内', week: '一周内', month: '一月内' }"
    />

    <AppSelect
      mobile-sheet
      mobile-list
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
  </div>
  <!-- 矮窗只让更新操作吸顶，避免搜索和筛选区占住大半个屏幕。 -->
  <slot v-if="separateNotice" name="renew" />
  <!-- 回顶按钮在各屏宽下都独立悬浮，不占用吸顶筛选栏的位置。 -->
  <slot name="actions" />
</template>
