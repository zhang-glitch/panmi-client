<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import { computed, defineAsyncComponent, onActivated, onDeactivated, ref, useTemplateRef } from 'vue'
import AppInput from '@/components/AppInput.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSessionStore } from '@/stores/session'
import { ElDropdown, ElDropdownMenu, ElDropdownItem } from 'element-plus'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useLibrary, tabs } from './composables/useLibrary'
import FavoritesPanel from '../account/panels/FavoritesPanel.vue'
import SubmissionsPanel from '../account/panels/SubmissionsPanel.vue'
import '../account/account.css'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import ToolFilterRow from './components/ToolFilterRow.vue'
import ToolCard from '@/modules/tools/ToolCard.vue'
import { useToolActions } from './composables/useToolActions'
import { useToolsCatalog } from './composables/useToolsCatalog'
const DecisionDialog = defineAsyncComponent(
  () => import('@/views/admin/review/components/DecisionDialog.vue'),
)
const session = useSessionStore()
const catalog = useToolsCatalog()
const {
  tab,
  select,
  selected,
  author,
  notice,
  failure: manageError,
  fetching,
  manage,
  close,
  changed,
} = useLibrary(catalog)
const revision = ref(0)
// 切换到个人中心后卸载私人面板，返回时复用有效快照，写入后重新读取。
const active = ref(true)
onDeactivated(() => {
  active.value = false
})
onActivated(() => {
  active.value = true
})
const filters = useTemplateRef<HTMLElement>('filters')
const site = useSiteStore()
const intro = computed(() => site.config?.tools.libraryIntro?.trim())
const {
  refresh,
  sort,
  total,
  categories,
  keyword,
  category,
  tag,
  tags,
  clear,
  rows,
  loading,
  showProgress,
  warning,
  error,
  cursor,
  load,
} = catalog
const { submitting, submit, favorite, pending, failure } = useToolActions()
const tagOptions = computed(() => tags.value.map((label) => ({ code: label, label })))
const replacing = computed(() => showProgress.value && !cursor.value)
const categoryLabel = computed(() => categories.value.find((t) => t.code === category.value)?.label)
const filtered = computed(() => !!(keyword.value || tag.value || category.value))
const noMatches = computed(() => !loading.value && !error.value && !cursor.value && !rows.value.length)
const emptyTitle = computed(() => {
  if (keyword.value) return '没有找到与「' + keyword.value + '」相关的工具'
  if (categoryLabel.value && category.value && !tag.value)
    return '「' + categoryLabel.value + '」暂时没有工具'
  if (tag.value && !category.value) return '暂无带有「' + tag.value + '」标签的工具'
  return '没有符合条件的工具'
})
function filterFromCard(label: string) {
  tag.value = label
  // 从长列表筛选时把条件带回视野。首屏已可见时不改变滚动位置。
  filters.value!.scrollIntoView?.({ block: 'nearest' })
}
function retryManagement() {
  manageError.value = ''
  refresh()
}
function cancelSubmission() {
  submitting.value = false
  close()
}
function saved() {
  submitting.value = false
  close()
  notice.value = '已提交，可在我的投稿查看进度'
  select('submissions')
  revision.value++
}
</script>
<template>
  <div class="wrap stack library">
    <div class="subhead">
      <h1>工具库</h1>
      <p v-if="intro" class="library-intro">{{ intro }}</p>
      <button class="primary" @click="submit" :disabled="categories.length === 1">
        <AppIcon name="plus" :size="16" />
        提交工具
      </button>
    </div>
    <div class="library-tabs" role="group" aria-label="工具视图">
      <button
        v-for="item in tabs"
        :key="item.id"
        :aria-pressed="tab === item.id"
        @click="select(item.id)"
      >
        <AppIcon :name="item.icon" :size="17" />
        {{ item.label }}
      </button>
      <RouterLink v-if="session.isAdmin" to="/admin/review" class="manage-link">
        工具管理
        <AppIcon name="arrow" :size="16" />
      </RouterLink>
    </div>
    <SuccessFeedback v-model="notice" />
    <div v-if="tab !== 'all'" class="personal account-content">
      <FavoritesPanel v-if="active && tab === 'favorites'">
        <button class="quiet" @click="select('all')">发现工具</button>
      </FavoritesPanel>
      <SubmissionsPanel v-else-if="active" :revision>
        <button class="quiet" :disabled="categories.length === 1" @click="submit">推荐新工具</button>
      </SubmissionsPanel>
    </div>
    <template v-else>
      <label>
        <AppIcon name="search" />
        <AppInput
          embedded
          type="search"
          enterkeyhint="search"
          dismiss-on-enter
          v-model.trim="keyword"
          maxlength="50"
          placeholder="搜索名称、简介或标签"
          aria-label="搜索工具"
        />
      </label>
      <div class="filter-block" ref="filters">
        <ToolFilterRow v-model="category" :items="categories" />
        <ToolFilterRow v-if="tagOptions.length" v-model="tag" :items="tagOptions" tags />
      </div>
      <div class="result-bar">
        <span aria-live="polite">
          {{ total != null ? '共 ' + total + ' 个工具' : '已显示 ' + rows.length + ' 个' }}
        </span>
        <button v-if="filtered" class="link" @click="clear">
          清空筛选
          <AppIcon name="close" :size="14" />
        </button>
        <AppSelect
          v-model="sort"
          aria-label="工具排序"
          mobile-sheet
          :options="{ latest: '最新收录', updated: '最近更新', name: '名称排序' }"
        />
      </div>
      <div v-if="manageError" role="alert" class="retry-note">
        {{ manageError }}
        <button class="link" @click="retryManagement">刷新列表</button>
      </div>
      <p v-if="warning">{{ warning }}</p>
      <p v-if="failure" role="alert">{{ failure }}</p>
      <div v-if="error && rows.length && !cursor" role="alert" class="retry-note">
        <span>{{ error }}</span>
        <button class="quiet" @click="refresh">
          <AppIcon name="retry" :size="16" />
          重试
        </button>
      </div>
      <div class="catalog-results" :aria-busy="loading">
        <div v-if="replacing" class="catalog-loading"><BrandLoading /></div>
        <div
          v-if="rows.length"
          class="grid"
          :inert="loading && !cursor"
          :class="{ updating: replacing }"
        >
          <ToolCard
            v-for="tool in rows"
            :key="tool.id"
            :tool
            :busy="pending.has(tool.id)"
            filterable
            @tag="filterFromCard"
            @favorite="favorite(tool.id, !tool.isFavorite)"
          >
            <ElDropdown
              v-if="session.isAdmin || (session.user && session.user.id === tool.submittedBy)"
              trigger="click"
              :persistent="false"
              placement="bottom-end"
              popper-class="tool-options"
              class="tool-menu"
            >
              <button
                class="menu-trigger"
                :disabled="!!fetching"
                :aria-busy="fetching === tool.id"
                :aria-label="'管理工具 ' + tool.name"
              >
                <AppIcon name="more" :size="21" />
              </button>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem @click="manage(tool.id, 'edit')">
                    <AppIcon name="edit" :size="16" />
                    编辑工具
                  </ElDropdownItem>
                  <ElDropdownItem v-if="session.isAdmin" @click="manage(tool.id, 'hide')">
                    <AppIcon name="eyeOff" :size="16" />
                    隐藏工具
                  </ElDropdownItem>
                  <ElDropdownItem v-if="session.isAdmin" divided @click="manage(tool.id, 'delete')">
                    <AppIcon name="trash" :size="16" class="danger-text" />
                    <span class="danger-text">删除工具</span>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ToolCard>
        </div>
        <div v-if="!replacing" role="status" class="end">
          <template v-if="loading"><BrandLoading v-if="showProgress" compact /></template>
          <div v-else-if="error && (!rows.length || cursor)" class="retry-note" role="alert">
            <span>{{ error }}</span>
            <button class="quiet" @click="load">
              <AppIcon name="retry" :size="16" />
              重试
            </button>
          </div>
          <button v-else-if="cursor" @click="load">加载更多</button>
          <EmptyState
            v-else-if="noMatches"
            class="catalog-empty"
            :icon="filtered ? 'search' : 'tools'"
            :title="filtered ? emptyTitle : '还没有工具，欢迎提交第一个'"
          >
            <template v-if="filtered">
              <p v-if="keyword && (category || tag)">试试其他关键词，或减少筛选条件。</p>
              <p v-else-if="keyword">换个更简短的关键词试试。</p>
              <p v-else-if="category && !tag">试试其他分类，或提交你常用的工具。</p>
              <p v-else>换个标签，或查看全部工具。</p>
              <button class="quiet" @click="clear">
                {{ keyword && (category || tag) ? '清空搜索和筛选' : '查看全部工具' }}
              </button>
            </template>
            <button v-if="categories.length > 1" class="link" @click="submit">推荐新工具</button>
          </EmptyState>
        </div>
      </div>
    </template>
    <SubmissionDialog
      v-if="submitting || author"
      :entry="author"
      @saved="saved"
      @close="cancelSubmission"
    />
    <DecisionDialog
      v-if="selected"
      :entry="selected.entry"
      :action="selected.action"
      @close="close"
      @reload="changed"
    />
  </div>
</template>
<style scoped>
.library {
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.library-tabs,
.result-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.library-tabs {
  border-bottom: var(--edge);
}
.library-tabs button,
.manage-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 46px;
  font-weight: 500;
  font-size: 15px;
  color: var(--secondary);
  padding: 0 14px;
  border-bottom: 3px solid transparent;
}
.library-tabs button[aria-pressed='true'] {
  color: var(--accent);
  border-color: var(--accent);
  font-weight: 650;
}
.library-tabs button:hover,
.manage-link {
  color: var(--accent);
}
.manage-link {
  margin-left: auto;
  white-space: nowrap;
  font-size: 14px;
}
.result-bar {
  font-size: 14px;
  color: var(--secondary);
  gap: 14px;
}
.result-bar :deep(.app-select) {
  width: 130px;
  margin-left: auto;
}
.result-bar :deep(.el-select__wrapper) {
  min-height: 38px;
}
.tool-menu {
  position: relative;
  z-index: 1;
  margin-left: -8px;
}
.menu-trigger {
  color: var(--secondary);
  width: 40px;
  height: 40px;
  border-radius: 12px;
}
.menu-trigger:hover {
  background: var(--tint);
  color: var(--accent);
}
.menu-trigger[aria-busy='true'] {
  background: var(--tint);
  cursor: progress;
}
:global(.tool-options.el-popper),
:global(.tool-options .el-dropdown-menu) {
  border-radius: 14px;
}
:global(.tool-options .el-dropdown-menu) {
  padding: 5px;
}
:global(.tool-options .el-dropdown-menu__item) {
  min-height: 44px;
  gap: 10px;
  padding-inline: 16px;
  border-radius: 10px;
}
.danger-text {
  color: var(--error);
}
.personal {
  min-width: 0;
  padding-top: 0;
}
.personal:has(.submission) {
  background: var(--surface);
  border: var(--edge);
  border-radius: 20px;
  overflow: hidden;
}
.catalog-empty .link {
  padding: 0 12px;
  min-height: 42px;
}
@media (max-width: 640px) {
  .library {
    gap: 8px;
  }
  .library > label {
    height: 46px;
  }
  .library-tabs {
    gap: 0;
    justify-content: space-between;
  }
  .library-tabs button,
  .manage-link {
    font-size: 14px;
    gap: 5px;
    padding: 0 4px;
  }
  .library-tabs:has(.manage-link) svg {
    display: none;
  }
  .manage-link {
    margin-left: 0;
  }
  .result-bar {
    font-size: 13px;
    gap: 8px;
  }
  .result-bar :deep(.app-select) {
    width: 112px;
  }
}
@media (max-width: 360px) {
  .library-tabs button,
  .manage-link {
    font-size: 13px;
  }
  .library-tabs svg,
  .result-bar button svg {
    display: none;
  }
}
.subhead {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  column-gap: 20px;
}
.subhead button {
  grid-area: 1 / 3;
}
.library-intro {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
@media (max-width: 720px) {
  .subhead {
    row-gap: 6px;
    column-gap: 0;
  }
  .library-intro {
    grid-area: 2 / 1 / 3 / -1;
    font-size: 13px;
  }
}
.catalog-empty {
  min-height: var(--feedback-height);
  padding: 8px 12px;
}
.catalog-empty button {
  margin-top: 10px;
}
label {
  display: flex;
  align-items: center;
  height: 50px;
  gap: 10px;
  position: sticky;
  top: 6px;
  z-index: 2;
  padding: 0 18px;
  color: var(--muted);
  background: var(--surface);
  border: var(--edge);
  border-radius: 14px;
  box-shadow: var(--soft);
}
label:focus-within {
  border-color: var(--blue);
}
.library :deep(:focus) {
  scroll-margin: 76px 0 100px;
}
.filter-block {
  scroll-margin-top: 68px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
}
.catalog-results {
  --feedback-height: clamp(224px, 30vh, 270px);
  min-height: var(--feedback-height);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
}
.catalog-loading,
.grid {
  grid-area: 1/1;
}
.catalog-loading {
  position: relative;
  z-index: 1;
  pointer-events: none;
  display: grid;
  place-items: center;
  min-height: var(--feedback-height);
}
.end:has(.catalog-empty),
.end:empty {
  padding: 0;
}
.grid.updating {
  opacity: 0.25;
}
@media (max-height: 650px) and (max-width: 720px) {
  .library-intro {
    display: none;
  }
  .catalog-results {
    --feedback-height: 175px;
  }
  .catalog-empty {
    gap: 5px;
    padding: 4px;
  }
}
</style>
