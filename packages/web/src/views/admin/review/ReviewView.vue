<script setup lang="ts">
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
import { computed } from 'vue'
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
const { replacing, rows, error, cursor, loading, next } = list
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
    <form class="review-search" @submit.prevent="search">
      <AppInput
        type="search"
        aria-label="工具名称或网址"
        placeholder="工具名称或网址"
        v-model.trim="keyword"
        clearable
        @clear="search"
      />
      <button class="quiet">查询</button>
    </form>
  </div>
  <SuccessFeedback v-model="notice" />
  <div class="refresh-region" :aria-busy="replacing">
    <BrandLoading v-if="replacing" class="refresh-progress" />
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
    :empty="!rows.length"
    :empty-title="status || visible || keyword ? '没有符合条件的工具' : '暂无工具投稿'"
    @next="next"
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
  grid-template-columns: minmax(max-content, 1fr) 154px minmax(250px, 370px);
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
  min-height: 42px;
}
@media (max-width: 900px) {
  .review-toolbar {
    grid-template-columns: minmax(0, 1fr) 152px;
  }
  .review-search {
    grid-column: 1/-1;
  }
}
@media (max-width: 560px) {
  .review-toolbar {
    grid-template-columns: minmax(0, 1fr);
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
</style>
