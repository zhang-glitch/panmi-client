<script setup lang="ts">
import RetryNote from '@/components/RetryNote.vue'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, onDeactivated, ref, useTemplateRef, watch } from 'vue'
import PhoneSheet from '@/components/PhoneSheet.vue'
import { usePhone } from '@/components/usePhone'
import { revealChoice } from '../tools/components/revealChoice'
import RankingPoster from '@/modules/github/RankingPoster.vue'
import RankingControls from './components/RankingControls.vue'
import RankingList from './components/RankingList.vue'
import RankingActions from './components/RankingActions.vue'
import { useSiteStore } from '@/stores/site'
import { useGithubRanking } from './composables/useGithubRanking'
import { useTemplate } from './composables/useTemplate'
const { boards, board, view, filter, change, unavailable, result, loading, warning, error, retry } =
  useGithubRanking()
const site = useSiteStore()
const expanded = ref(false)
const phone = usePhone()
function closeBoards() {
  expanded.value = false
}
watch(phone, closeBoards)
onDeactivated(closeBoards)
const rail = useTemplateRef<HTMLElement>('rail')
const stage = useTemplateRef<HTMLElement>('stage')
// 从吸顶栏换视图或打开筛选时，把对应内容带回屏内。首屏操作保持页面位置。
function revealStart() {
  const el = stage.value!
  if (phone.value && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
}
// 只滚动标签栏。直达某个榜单、收起全部或旋转屏幕后，当前项仍在可见范围内。
watch(
  [rail, phone, expanded, board],
  ([el, mobile, open], _, cleanup) => {
    if (!el || !mobile || open) return
    // 首次观察与栏宽变化都会触发，此时按钮已按最新布局排好。
    const observer = new ResizeObserver(() => revealChoice(el))
    observer.observe(el)
    cleanup(() => observer.disconnect())
  },
  { flush: 'post' },
)
function selectBoard(id: string) {
  closeBoards()
  change({ board: id })
}
const defaultTheme = computed(() => board.value?.template ?? result.value?.template ?? 'paper')
const { personal, selected, choose, temporary } = useTemplate(
  computed(() => board.value?.id),
  defaultTheme,
)
const sheet = computed(() => result.value && { ...result.value, template: selected.value })
const poster = useTemplateRef<InstanceType<typeof RankingPoster>>('poster')
const showPoster = computed(
  () => view.value === 'poster' && (loading.value || !!sheet.value?.items.length),
)
const showInfo = computed(() => !showPoster.value || poster.value?.ready)
</script>
<template>
  <div class="wrap stack github">
    <h1>GitHub 榜</h1>
    <template v-if="board">
      <div class="board-picker">
        <button
          class="all-boards link"
          v-if="phone && boards.length > 3"
          aria-haspopup="dialog"
          :aria-expanded="expanded"
          @click="expanded = true"
        >
          全部榜单
          <AppIcon name="down" :size="16" />
        </button>
        <div ref="rail" class="boards">
          <button
            class="chip"
            v-for="item in boards"
            :key="item.id"
            :aria-pressed="board.id === item.id"
            @click="selectBoard(item.id)"
          >
            <span>{{ item.name }}</span>
          </button>
        </div>
        <PhoneSheet v-if="expanded" title="全部榜单" @close="closeBoards">
          <div class="board-options">
            <button
              v-for="item in boards"
              :key="item.id"
              :aria-pressed="item.id === board.id"
              :autofocus="item.id === board.id"
              @click="item.id === board.id ? closeBoards() : selectBoard(item.id)"
            >
              {{ item.name }}
              <AppIcon v-if="item.id === board.id" name="check" :size="17" />
            </button>
          </div>
        </PhoneSheet>
      </div>
      <p v-if="unavailable">原榜单已停用，已显示首个公开榜单</p>
      <div class="rank-stage" ref="stage">
        <aside class="rank-controls" aria-label="榜单设置与导出">
          <RankingControls
            :filter
            :view
            :selected
            :personal
            :default-theme="defaultTheme"
            :temporary
            @choose="choose"
            @reveal="revealStart"
            @change="change"
          />
          <RetryNote v-if="warning && showInfo" class="start" :message="warning" notice @retry="retry" />
          <div v-if="sheet && showInfo" class="rank-info">
            <RankingActions :data="sheet" :canvas="showPoster ? poster?.currentCanvas : undefined" />
          </div>
        </aside>
        <div class="rank-output">
          <RankingPoster v-if="showPoster" ref="poster" :data="sheet" />
          <RankingList v-else-if="sheet?.items.length" :data="sheet" />
          <div v-else class="end" role="status">
            <template v-if="loading"><BrandLoading fill /></template>
            <RetryNote v-else-if="error" fill :message="error" @retry="retry" />
            <EmptyState v-else-if="!sheet?.items.length" title="暂无结果">
              <button class="quiet" @click="change({ board: board.id })">重置筛选</button>
            </EmptyState>
          </div>
        </div>
      </div>
    </template>
    <div class="end" v-else-if="!site.config"><BrandLoading v-if="!site.failed" fill /></div>
    <EmptyState v-else title="暂无公开榜单">
      <RouterLink to="/" class="link">返回首页</RouterLink>
    </EmptyState>
  </div>
</template>
<style scoped>
.github {
  grid-template-columns: minmax(0, 1fr);
  width: min(1010px, calc(100% - 48px));
}
.github h1 {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.rank-stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 28px;
  align-items: start;
}
.rank-output {
  grid-area: 1/1;
  min-width: 0;
}
.rank-controls {
  position: sticky;
  top: 24px;
  background: var(--surface);
  border-radius: 20px;
  box-shadow: var(--soft);
  padding: 22px;
}
.rank-controls,
.rank-info {
  display: grid;
  gap: 20px;
  grid-template-columns: minmax(0, 1fr);
}
/* 没有可展示的结果时，手机工具栏和桌面侧栏都不占位，保留已选视图和筛选。 */
.rank-stage:has(.rank-output :is(.fill-loading, .fill-retry)) .rank-controls {
  display: none;
}
@media (min-width: 901px) {
  .rank-output:has(.fill-loading, .fill-retry) {
    grid-column: 1 / -1;
  }
  .rank-controls {
    max-height: calc(100dvh - 48px);
    overflow: auto;
    scrollbar-width: thin;
  }
}
@media (min-width: 901px) and (max-width: 980px) {
  .rank-controls {
    max-height: calc(100dvh - 115px - env(safe-area-inset-bottom));
  }
}
@media (max-width: 900px) {
  .github {
    width: min(680px, 92%);
  }
  .rank-stage {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .rank-controls {
    position: static;
    padding: 14px;
    gap: 10px;
    border-radius: 16px;
  }
  .rank-info {
    gap: 10px;
  }
}
.boards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 5px 0;
}
.all-boards {
  display: none;
}
.boards .chip {
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}
@media (max-width: 720px) {
  .github {
    gap: 3px;
  }
  .board-picker {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    min-width: 0;
  }
  .rank-stage {
    gap: 8px;
    reading-flow: flex-visual;
  }
  /* 视图切换在内容上方，保存和复制跟随本次结果，避免遮住仓库链接。 */
  .rank-controls {
    display: contents;
  }
  .rank-info {
    order: 1;
    padding: 4px 8px 0;
    gap: 2px;
    border-radius: 16px;
    background: var(--surface);
  }
  .rank-info :deep(.source) {
    margin: 0;
  }
  .all-boards {
    position: relative;
    flex: none;
    display: inline-flex;
    order: 2;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    font-size: 13px;
    padding: 0 3px 0 6px;
  }
  .all-boards::before {
    content: '';
    position: absolute;
    left: -3px;
    height: 18px;
    border-left: var(--edge);
  }
  .all-boards[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }
  .boards {
    position: relative;
    flex: 1;
    min-width: 0;
    gap: 3px;
    padding: 6px 14px 6px 0;
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    mask-image: linear-gradient(to right, #000 calc(100% - 14px), transparent);
    scroll-padding-inline: 14px;
  }
  .boards .chip {
    position: relative;
    flex: none;
    min-height: 32px;
    min-width: 44px;
    padding: 0 9px;
    border-radius: 9px;
    font-size: 13px;
  }
  .boards .chip span {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* 上下的透明触区只覆盖本行留白，横滑仍由标签栏处理。 */
  .boards .chip::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
  .board-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding-block: 4px;
  }
  .board-options button {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 5px;
    min-height: 36px;
    padding: 5px;
    background: var(--weak);
    border-radius: 9px;
    font-size: 13px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .board-options button::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }
  .board-options button[aria-pressed='true'] {
    color: var(--accent);
    background: var(--tint);
    font-weight: 600;
  }
  .board-options svg {
    flex: none;
  }
}
.boards .chip[aria-pressed='true'] {
  color: white;
  background: var(--button);
}
.github :deep(.app-textarea .el-textarea__inner) {
  min-height: 150px;
}
</style>
