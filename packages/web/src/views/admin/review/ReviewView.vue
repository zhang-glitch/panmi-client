<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import AppInput from '@/components/AppInput.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useReviewList } from './composables/useReviewList'
import ReviewEntry from './components/ReviewEntry.vue'
import DecisionDialog from './components/DecisionDialog.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
const tabs = { '': '全部', pending: '待审', approved: '已通过', rejected: '已拒绝' }
const { keyword, status, visible, list, search, selected, notice, choose, reload, filter } =
  useReviewList()
const { replacing, rows, error, cursor, loading, next } = list
</script>
<template>
  <div class="review-toolbar">
    <h2>工具审核</h2>
    <form class="review-search" @submit.prevent="search">
      <AppInput
        type="search"
        class="filter"
        aria-label="工具名称或网址"
        placeholder="工具名称或网址"
        v-model.trim="keyword"
      />
      <button class="quiet">查询</button>
    </form>
    <div class="admin-filters">
      <button
        class="chip"
        v-for="(name, key) in tabs"
        :key="key"
        :aria-pressed="status === key"
        @click="filter(key)"
      >
        {{ name }}
      </button>
    </div>
    <AppSelect
      aria-label="展示状态"
      v-model="visible"
      @change="search"
      :options="{ '': '全部展示状态', true: '展示中', false: '未展示' }"
    />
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
  <PageStatus v-if="!replacing" :loading :error :cursor :empty="!rows.length" @next="next" />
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
  grid-template-columns: minmax(0, 1fr) 360px;
  grid-template-areas: 'title search' 'tabs visibility';
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
h2 {
  grid-area: title;
}
.review-search {
  grid-area: search;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.review-search .app-input.filter {
  flex: 1;
  min-width: 0;
  width: 0;
}
.admin-filters {
  grid-area: tabs;
  margin: 0;
}
.app-select {
  grid-area: visibility;
  justify-self: end;
}
@media (max-width: 720px) {
  .review-search .quiet {
    padding-inline: 12px;
  }
  .review-toolbar {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'title visibility' 'search search' 'tabs tabs';
  }
}
</style>
