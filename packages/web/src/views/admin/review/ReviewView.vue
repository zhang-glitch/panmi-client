<script setup lang="ts">
import RetryNote from '@/components/RetryNote.vue'
import CreateAction from '@/modules/admin/CreateAction.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import AppInput from '@/components/AppInput.vue'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useReviewList } from './composables/useReviewList'
import ReviewEntry from './components/ReviewEntry.vue'
import DecisionDialog from './components/DecisionDialog.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
import type { ToolFilters } from '@/api/admin/review'
import { computed, ref } from 'vue'
import type { Submission } from '@/api/tools'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import { useSiteStore } from '@/stores/site'
const site = useSiteStore()
const publishing = ref(false)
function published(result: Submission) {
  publishing.value = false
  reload(result.status === 'approved' && result.visible ? '工具已发布' : '已提交，待审核')
}
const tabs = computed(
  () =>
    [
      { value: '', label: '全部' },
      { value: 'pending', label: '待审', count: pendingCount.value },
      { value: 'approved', label: '已通过' },
      { value: 'rejected', label: '已拒绝' },
    ] satisfies { value: ToolFilters['status']; label: string; count?: number }[],
)
const {
  pendingCount,
  keyword,
  status,
  visible,
  list,
  search,
  selected,
  notice,
  choose,
  reload,
  filter,
  resetFilters,
} = useReviewList()
const { replacing, rows, error, cursor, paged, loading, next } = list
function nextPage() {
  if (site.failed && !site.config) void site.load()
  return next()
}
// 手机提交查询时收起软键盘，输入与状态筛选共用同一套即时生效逻辑。
function submitSearch() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  search()
}
</script>
<template>
  <div class="review-toolbar">
    <SourceSegments
      :model-value="status"
      @update:model-value="filter"
      :options="tabs"
      aria-label="审核状态"
    />
    <AppSelect
      aria-label="展示状态"
      v-model="visible"
      @change="search"
      :options="{ '': '全部展示状态', true: '展示中', hidden: '已隐藏', false: '未展示' }"
    />
    <form class="review-search" @submit.prevent="submitSearch">
      <AppInput
        type="search"
        dismiss-on-enter
        aria-label="工具名称或网址"
        placeholder="工具名称或网址"
        v-model.trim="keyword"
        clearable
        @clear="search"
      />
      <button class="quiet">查询</button>
    </form>
    <RetryNote
      v-if="site.failed && !site.config && !loading && !error"
      message="分类加载失败"
      @retry="site.load"
    />
    <CreateAction
      v-else
      :disabled="!site.config?.tools.categories.length"
      class="publish-tool"
      @click="publishing = true"
    >
      发布工具
    </CreateAction>
  </div>
  <SubmissionDialog v-if="publishing" @close="publishing = false" @saved="published" />
  <SuccessFeedback v-model="notice" />
  <div class="review-legend" v-if="rows.length" aria-hidden="true">
    <span>工具信息</span>
    <span>投稿人 / 时间</span>
    <span>状态</span>
    <span>操作</span>
  </div>
  <div class="refresh-region review-rows" :aria-busy="replacing">
    <BrandLoading v-if="replacing" class="refresh-progress" fill />
    <ReviewEntry
      v-for="row in rows"
      :inert="replacing"
      :entry="row"
      :key="row.id"
      @choose="choose(row, $event)"
    />
  </div>
  <PageStatus
    v-if="!replacing"
    :loading
    :error
    :cursor
    :paged
    :empty="!rows.length"
    :empty-title="status || visible || keyword ? '没有符合条件的工具' : '暂无工具投稿'"
    @next="nextPage"
  >
    <button v-if="status || visible || keyword" class="quiet" @click="resetFilters">清空筛选</button>
  </PageStatus>
  <DecisionDialog
    v-if="selected"
    :entry="selected.entry"
    :action="selected.action"
    @close="selected = undefined"
    @reload="reload"
  />
</template>

<style scoped>
.review-toolbar {
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) 146px minmax(252px, 330px) auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 17px;
}
.review-toolbar .source-segments {
  margin-right: auto;
}
.review-toolbar :deep(.app-select) {
  width: 100%;
}
.review-search {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}
.review-search :deep(.app-input) {
  min-width: 0;
  flex: 1;
}
.review-search button {
  min-height: var(--control-height);
}
@media (max-width: 1060px) {
  .review-toolbar {
    grid-template-columns: 160px minmax(0, 1fr) auto;
  }
  .review-toolbar .source-segments {
    grid-column: 1/-1;
  }
}
@media (max-width: 645px) {
  .review-toolbar {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 9px;
  }
  .review-toolbar .source-segments {
    width: 100%;
  }
  .review-toolbar :deep(.source-segments button) {
    padding: 0 4px;
    flex: 1;
    font-size: 13px;
  }
  .review-toolbar :deep(.app-select) {
    width: 100%;
  }
  .review-search {
    grid-area: 3 / 1 / 4 / -1;
  }
  .review-search button {
    padding-inline: 10px;
  }
}
@media (max-width: 370px) {
  .review-search {
    gap: 6px;
  }
  .review-search :deep(.el-input__wrapper) {
    padding-inline: 9px;
  }
  .review-search button {
    padding-inline: 7px;
  }
}
.review-toolbar .publish-tool {
  min-height: var(--control-height);
  white-space: nowrap;
}
.review-legend,
.review-rows {
  --review-grid: minmax(0, 1fr) minmax(132px, 17%) 106px 264px;
}
/* 复审时还需管理已发布版本，为五个操作预留同一列宽。 */
.review-legend:has(+ .review-rows .awaiting .visibility-action),
.review-rows:has(.awaiting .visibility-action) {
  --review-grid: minmax(0, 1fr) minmax(132px, 17%) 106px 308px;
}
.review-legend {
  display: grid;
  grid-template-columns: var(--review-grid);
  align-items: center;
  gap: 16px;
  padding: 11px 16px;
  font-size: 13px;
  font-weight: 600;
  color: var(--secondary);
  background: var(--weak);
  border-radius: 10px;
}
.review-legend :last-child {
  text-align: right;
  padding-right: 10px;
}
@media (max-width: 1000px) {
  .review-legend {
    display: none;
  }
}
</style>
