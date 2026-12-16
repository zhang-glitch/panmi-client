<script setup lang="ts">
import { computed } from 'vue'
import { posterLabels } from '@/modules/github/ranking'
import RankingPoster from '@/modules/github/RankingPoster.vue'
import RankingControls from './components/RankingControls.vue'
import RankingList from './components/RankingList.vue'
import RankingActions from './components/RankingActions.vue'
import { useGithubRanking } from './composables/useGithubRanking'
import { useTemplate } from './composables/useTemplate'
const { boards, board, view, filter, change, unavailable, result, loading, warning, error, retry } =
  useGithubRanking()
const defaultTheme = computed(() => board.value?.template ?? result.value?.template ?? 'paper')
const { personal, selected, choose, temporary } = useTemplate(
  computed(() => board.value?.id),
  defaultTheme,
)
const sheet = computed(() => result.value && { ...result.value, template: selected.value })
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'medium',
  timeStyle: 'short',
  hour12: false,
})
</script>
<template>
  <div class="wrap stack github">
    <h1>GitHub 榜</h1>
    <template v-if="board">
      <div class="boards">
        <button
          class="chip"
          v-for="item in boards"
          :key="item.id"
          :aria-pressed="board.id === item.id"
          @click="change({ board: item.id })"
        >
          {{ item.name }}
        </button>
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
          <p v-if="warning">
            {{ warning }}
            <button class="link" @click="retry">重试</button>
          </p>
          <div v-if="sheet" class="rank-info">
            <p class="meta">
              {{
                sheet.mode === 'trend'
                  ? 'GitHub Trending · 来源原序'
                  : sheet.mode === 'active'
                    ? 'GitHub Search · 按推送时间筛选'
                    : sheet.period === 'all'
                      ? 'GitHub Search'
                      : 'GitHub Search · 按创建时间筛选'
              }}
              · {{ posterLabels(sheet).column }} · {{ posterLabels(sheet).date }}
              <span>获取于 {{ clock.format(new Date(sheet.fetchedAt)) }}（北京时间）</span>
            </p>
            <RankingActions :data="sheet" />
          </div>
        </aside>
        <div class="rank-output">
          <template v-if="sheet && sheet.items.length">
            <RankingPoster v-if="view === 'poster'" :data="sheet" />
            <RankingList v-else :data="sheet" />
          </template>
          <div class="end" role="status">
            <template v-if="loading">加载中…</template>
            <template v-else-if="error">
              {{ error }}
              <button @click="retry">重试</button>
            </template>
            <template v-else-if="!sheet?.items.length">
              暂无结果
              <button class="link" @click="change({ board: board.id })">重置筛选</button>
            </template>
          </div>
        </div>
      </div>
    </template>
    <p v-else>
      暂无公开榜单
      <RouterLink to="/" class="link">返回首页</RouterLink>
    </p>
  </div>
</template>
<style scoped>
.github {
  grid-template-columns: minmax(0, 1fr);
  width: min(974px, calc(100% - 48px));
  padding-top: 20px;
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
  grid-template-columns: minmax(0, 1fr) 304px;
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
  border: var(--edge);
  border-radius: 20px;
  box-shadow: var(--soft);
  padding: 20px;
}
.rank-controls,
.rank-info {
  display: grid;
  gap: 12px;
  grid-template-columns: minmax(0, 1fr);
}
.rank-controls :deep(select) {
  max-width: 100%;
}
.rank-controls :deep(.buttonrow button) {
  padding-inline: 10px;
}
@media (max-width: 900px) {
  .github {
    width: min(680px, 92%);
    padding-top: 8px;
  }
  .rank-stage {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .rank-controls {
    display: contents;
  }
  .rank-info {
    order: 2;
  }
}
.boards {
  display: flex;
  overflow-x: auto;
  gap: 8px;
  padding: 5px 0;
}
.boards .chip[aria-pressed='true'] {
  color: white;
  background: var(--button);
}
.github :deep(textarea) {
  border: var(--edge);
  background: var(--surface);
  border-radius: 14px;
  padding: 10px;
}
.github :deep(textarea) {
  width: 100%;
  min-height: 150px;
  color: var(--ink);
}

.meta span {
  display: inline-block;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: 14px;
  color: var(--muted);
}
</style>
