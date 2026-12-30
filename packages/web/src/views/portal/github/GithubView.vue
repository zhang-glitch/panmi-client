<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/EmptyState.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, ref, useTemplateRef } from 'vue'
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
function selectBoard(board: string) {
  expanded.value = false
  change({ board })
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
          v-if="boards.length > 3"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? '收起' : '全部榜单' }}
          <AppIcon name="down" :size="16" />
        </button>
        <div class="boards" :class="{ collapsed: boards.length > 3 && !expanded }">
          <button
            class="chip"
            v-for="item in boards"
            :key="item.id"
            :aria-pressed="board.id === item.id"
            @click="selectBoard(item.id)"
          >
            {{ item.name }}
          </button>
        </div>
      </div>
      <p v-if="unavailable">原榜单已停用，已显示首个公开榜单</p>
      <div class="rank-stage">
        <aside class="rank-controls" aria-label="榜单设置与导出">
          <RankingControls
            :filter
            :view
            :selected
            :personal
            :default-theme="defaultTheme"
            :temporary
            @choose="choose"
            @change="change"
          />
          <div v-if="warning && showInfo" class="retry-note start" role="status">
            <span>{{ warning }}</span>
            <button class="quiet" @click="retry">
              <AppIcon name="retry" :size="16" />
              重试
            </button>
          </div>
          <div v-if="sheet && showInfo" class="rank-info">
            <RankingActions :data="sheet" :canvas="showPoster ? poster?.currentCanvas : undefined" />
          </div>
        </aside>
        <div class="rank-output">
          <RankingPoster v-if="showPoster" ref="poster" :data="sheet" />
          <RankingList v-else-if="sheet?.items.length" :data="sheet" />
          <div v-else class="end" role="status">
            <template v-if="loading"><BrandLoading fill /></template>
            <div v-else-if="error" class="retry-note" role="alert">
              <span>{{ error }}</span>
              <button class="quiet" @click="retry">
                <AppIcon name="retry" :size="16" />
                重试
              </button>
            </div>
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
@media (min-width: 901px) {
  /* 列表请求和海报首绘共用整行，失败时仍可切换榜单设置。 */
  .rank-stage:has(.rank-output .fill-loading) .rank-controls {
    display: none;
  }
  .rank-output:has(.fill-loading) {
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
  .board-picker {
    display: flex;
    align-items: flex-start;
    gap: 5px;
  }
  .all-boards {
    display: inline-flex;
    order: 2;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    font-size: 14px;
    padding: 0 4px;
  }
  .all-boards[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }
  .boards {
    flex: 1;
    min-width: 0;
    gap: 3px;
    padding: 0;
  }
  .boards .chip {
    min-height: 44px;
    padding: 0 9px;
    font-size: 13px;
  }
  .boards.collapsed .chip:nth-child(n + 3):not([aria-pressed='true']) {
    display: none;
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
