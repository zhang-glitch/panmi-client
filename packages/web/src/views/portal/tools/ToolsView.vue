<script setup lang="ts">
import EmptyState from '@/components/EmptyState.vue'
import { computed, defineAsyncComponent, onActivated, onDeactivated, ref, useTemplateRef } from 'vue'
import AppInput from '@/components/AppInput.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSessionStore } from '@/stores/session'
import ToolMenu from './components/ToolMenu.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useLibrary, tabs } from './composables/useLibrary'
import FavoritesPanel from '../account/panels/FavoritesPanel.vue'
import SubmissionsPanel from '../account/panels/SubmissionsPanel.vue'
import '../account/account.css'
import { useSiteStore } from '@/stores/site'
import AppIcon from '@/components/AppIcon.vue'
import type { Submission } from '@/api/tools'
import SubmissionDialog from '@/modules/tools/SubmissionDialog.vue'
import ToolFilterRow from './components/ToolFilterRow.vue'
import CategoryNav from './components/CategoryNav.vue'
import { categoryIcon } from '@/modules/tools/categoryIcon'
import ToolCard from '@/modules/tools/ToolCard.vue'
import VirtualList from '@/modules/records/VirtualList.vue'
import { useAutoPage } from '@/modules/records/useAutoPage'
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
const intro = computed(() => site.config?.tools.libraryIntro)
const {
  refresh,
  sort,
  total,
  categories,
  navigation,
  sections,
  keyword,
  category,
  selectedTags,
  toggleTag,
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
const moreTools = useTemplateRef<HTMLButtonElement>('moreTools')
useAutoPage(moreTools, load, () => !cursor.value || !!error.value || loading.value)
const { submitting, submit, favorite, pending, failure } = useToolActions()
const hasTags = computed(() => selectedTags.value.length > 0)
const replacing = computed(() => showProgress.value && !cursor.value)
const categoryLabel = computed(() => navigation.value.find((t) => t.code === category.value)?.label)
const filtered = computed(() => !!(keyword.value || hasTags.value || category.value))
const noMatches = computed(() => !loading.value && !error.value && !cursor.value && !rows.value.length)
const emptyTitle = computed(() => {
  if (keyword.value) return '没有找到与「' + keyword.value + '」相关的工具'
  if (categoryLabel.value && category.value && !hasTags.value)
    return '「' + categoryLabel.value + '」暂时没有工具'
  if (selectedTags.value.length === 1 && !category.value)
    return '暂无带有「' + selectedTags.value[0] + '」标签的工具'
  return '没有符合条件的工具'
})
function chooseCategory(code: string) {
  category.value = code
  filters.value!.scrollIntoView?.({ block: 'nearest' })
}
function filterFromCard(label: string) {
  toggleTag(label)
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
function saved(result: Submission) {
  submitting.value = false
  close()
  // 以写入回执为准，重放请求时仍展示实际审核状态。
  if (result.status === 'approved' && result.visible) {
    select('all')
    session.catalogRevision++
    notice.value = '工具已发布'
    return
  }
  notice.value = '已提交，待审核'
  select('submissions')
  revision.value++
}
</script>
<template>
  <div class="wrap stack library">
    <div class="subhead">
      <h1>工具库</h1>
      <p v-if="intro && tab === 'all'" class="library-intro">{{ intro }}</p>
      <button class="primary" @click="submit" :disabled="categories.length === 1">
        <AppIcon name="plus" :size="16" />
        {{ session.isAdmin ? '发布工具' : '提交工具' }}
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
      <SubmissionsPanel v-else-if="active" :revision embedded />
    </div>
    <div v-else class="discovery">
      <CategoryNav :items="navigation" :selected="category" @choose="chooseCategory" />
      <div class="catalog-main">
        <label class="tool-search">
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
          <ToolFilterRow v-if="tags.length" :items="tags" :selected="selectedTags" @toggle="toggleTag" />
          <div class="result-bar">
            <span aria-live="polite" class="tool-count">
              <template v-if="selectedTags.length > 1">
                <span class="visually-hidden">匹配任一标签</span>
                {{ '匹配 ' + (total ?? rows.length) + ' 个工具' }}
              </template>
              <template v-else>
                {{ total != null ? '共 ' + total + ' 个工具' : '已显示 ' + rows.length + ' 个' }}
              </template>
            </span>
            <button v-if="filtered && !noMatches" class="link" @click="clear">清空筛选</button>
            <AppSelect
              v-model="sort"
              aria-label="工具排序"
              mobile-sheet
              :options="{ latest: '最新收录', updated: '最近更新', name: '名称排序' }"
            />
          </div>
        </div>
        <div v-if="manageError" role="alert" class="retry-note">
          {{ manageError }}
          <button class="link" @click="retryManagement">刷新列表</button>
        </div>
        <p v-if="warning">{{ warning }}</p>
        <SuccessFeedback v-model="failure" error />
        <div v-if="error && rows.length && !cursor" role="alert" class="retry-note">
          <span>{{ error }}</span>
          <button class="quiet" @click="refresh">
            <AppIcon name="retry" :size="16" />
            重试
          </button>
        </div>
        <div class="catalog-results" :aria-busy="loading">
          <div v-if="replacing" class="catalog-loading"><BrandLoading /></div>
          <div class="sections" v-if="rows.length">
            <section v-for="section in sections" :key="section.code" class="category-section">
              <header v-if="section.code" class="group-heading">
                <AppIcon :name="categoryIcon(section.code) || 'tools'" :size="20" />
                <h2>{{ section.label }}</h2>
                <span>{{ section.count }}</span>
                <button
                  v-if="section.count != null && section.count > section.items.length"
                  class="link"
                  :aria-label="'查看全部' + section.label"
                  @click="chooseCategory(section.code)"
                >
                  查看全部
                  <AppIcon name="arrow" :size="16" />
                </button>
              </header>
              <VirtualList
                v-slot="{ batch }"
                cards
                :items="section.items"
                :inert="loading && !cursor"
                :class="{ updating: replacing }"
              >
                <!-- 续页和单卡收藏时复用未变的卡片，避免逐个更新管理菜单。 -->
                <ToolCard
                  v-for="tool in batch"
                  :key="tool.id"
                  v-memo="[
                    tool,
                    tool.isFavorite,
                    pending.get(tool.id),
                    section.code,
                    selectedTags,
                    session.user?.id,
                    session.isAdmin,
                    fetching,
                  ]"
                  :tool
                  :busy="pending.has(tool.id)"
                  :saved="pending.get(tool.id) ?? tool.isFavorite"
                  :grouped="!!section.code"
                  :selected-tags="selectedTags"
                  @tag="filterFromCard"
                  @favorite="favorite(tool.id, !tool.isFavorite)"
                >
                  <ToolMenu
                    v-if="session.isAdmin"
                    :name="tool.name"
                    :disabled="!!fetching"
                    :busy="fetching === tool.id"
                    @select="manage(tool.id, $event)"
                  />
                  <button
                    v-else-if="session.user && session.user.id === tool.submittedBy"
                    class="tool-menu menu-trigger"
                    title="编辑工具"
                    :aria-label="'编辑工具 ' + tool.name"
                    :disabled="!!fetching"
                    :aria-busy="fetching === tool.id"
                    @click="manage(tool.id, 'edit')"
                  >
                    <AppIcon name="edit" :size="17" />
                  </button>
                </ToolCard>
              </VirtualList>
            </section>
          </div>
          <div v-if="!replacing" role="status" class="end" :class="{ paging: cursor }">
            <template v-if="loading"><BrandLoading v-if="showProgress" compact /></template>
            <div v-else-if="error && (!rows.length || cursor)" class="retry-note" role="alert">
              <span>{{ error }}</span>
              <button class="quiet" @click="load">
                <AppIcon name="retry" :size="16" />
                重试
              </button>
            </div>
            <button v-else-if="cursor" ref="moreTools" class="link" @click="load">加载更多</button>
            <EmptyState
              v-else-if="noMatches"
              class="catalog-empty"
              :icon="filtered ? 'search' : 'tools'"
              :title="filtered ? emptyTitle : '暂无工具'"
            >
              <button v-if="filtered" class="quiet" @click="clear">
                {{ keyword && (category || hasTags) ? '清空搜索和筛选' : '查看全部工具' }}
              </button>
            </EmptyState>
          </div>
        </div>
      </div>
    </div>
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
.discovery {
  display: grid;
  min-width: 0;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
  margin-top: 6px;
}
.catalog-main,
.sections,
.category-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
}
.sections {
  gap: 28px;
}
.group-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  color: var(--accent);
}
.group-heading > svg {
  flex: none;
}
.group-heading h2,
.group-heading span {
  font-family: var(--title);
  line-height: 1.45;
}
.group-heading h2 {
  font-size: 19px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.group-heading span {
  font-size: 14px;
  font-weight: 500;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.group-heading button {
  display: inline-flex;
  align-items: center;
  gap: var(--action-icon-gap);
  margin-left: auto;
  min-height: 36px;
  padding-inline: 10px;
  font-size: var(--action-font-size);
  font-weight: 500;
  white-space: nowrap;
  border-radius: 10px;
}
@media (min-width: 981px) {
  /* 19px 中文粗体的字面中心比图标和数字低约 1px。 */
  .group-heading h2 {
    translate: 0 -1px;
  }
  .library {
    width: min(1260px, 94%);
  }
  .filter-block {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
  .filter-block .result-bar {
    grid-column: 2;
    align-self: start;
  }
}
@media (min-width: 981px) and (max-width: 1239px) {
  .discovery {
    gap: 18px;
    grid-template-columns: 176px minmax(0, 1fr);
  }
  .sections .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 980px) {
  .discovery {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    margin-top: 0;
  }
  .catalog-main {
    display: contents;
  }
  .catalog-main .tool-search {
    grid-row: 1;
    top: 5px;
    height: 46px;
    z-index: 5;
  }
  .catalog-main .filter-block {
    scroll-margin-top: 112px;
    gap: 0;
  }
  .library .discovery :deep(:focus) {
    scroll-margin-top: 116px;
  }
  .group-heading h2 {
    font-size: 17px;
  }
  .group-heading button {
    font-size: var(--action-font-compact);
  }
  .category-section {
    gap: 8px;
  }
  .sections {
    gap: 20px;
  }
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
  gap: var(--action-icon-gap);
  min-height: 46px;
  font-weight: 500;
  font-size: var(--action-font-size);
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
  font-size: var(--action-font-size);
}
.result-bar {
  font-size: 14px;
  color: var(--secondary);
  gap: 14px;
}
.tool-count {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.result-bar button {
  min-height: max(38px, var(--action-height));
  white-space: nowrap;
}
@media (max-width: 640px) {
  .library .result-bar :deep(.mobile-picker) {
    min-height: var(--action-height);
    width: auto;
    min-width: 0;
    padding-inline: 6px;
  }
}
.result-bar :deep(.app-select) {
  width: 130px;
  margin-left: auto;
}
.result-bar :deep(.el-select__wrapper) {
  min-height: 38px;
}
.menu-trigger[aria-busy='true'] {
  cursor: progress;
}
:global(.tool-options.el-popper) {
  --el-dropdown-menuItem-hover-fill: var(--weak);
  --el-dropdown-menuItem-hover-color: var(--ink);
  border-radius: 14px;
  border-color: color-mix(in srgb, var(--line) 70%, transparent);
  box-shadow:
    0 12px 34px #0e214a1c,
    0 2px 6px #0e214a0a;
}
:global(.tool-options .el-dropdown-menu) {
  padding: 5px;
  border-radius: 14px;
}
:global(.tool-options .el-dropdown-menu__item) {
  min-height: max(38px, var(--action-height));
  min-width: 122px;
  gap: var(--action-gap);
  padding: 0 13px;
  border-radius: 9px;
  font-size: var(--action-font-size);
  font-weight: 500;
  color: var(--ink);
}
:global(.tool-options .el-dropdown-menu__item svg) {
  margin: 0;
  color: var(--muted);
}
:global(.tool-options .el-dropdown-menu__item:is(:hover, :focus, .is-focus)) {
  background: var(--weak);
  color: var(--accent);
}
:global(.tool-options .el-dropdown-menu__item:is(:hover, :focus, .is-focus) svg) {
  color: inherit;
}
:global(.tool-options .el-dropdown-menu__item--divided) {
  margin: 4px 8px;
  border-color: color-mix(in srgb, var(--line) 70%, transparent);
}
:global(.tool-options .el-dropdown-menu__item.danger-text),
:global(.tool-options .el-dropdown-menu__item.danger-text svg) {
  color: var(--action-danger);
}
:global(.tool-options .el-dropdown-menu__item.danger-text:is(:hover, :focus, .is-focus)) {
  color: var(--action-danger-hover);
  background: color-mix(in srgb, var(--action-danger) 10%, var(--surface));
}
@media (max-width: 720px), (pointer: coarse) {
  :global(.tool-options .el-dropdown-menu__item) {
    min-height: 44px;
    min-width: 136px;
  }
}
.personal {
  min-width: 0;
  padding-top: 0;
}
.catalog-empty .link {
  padding: 0 12px;
  min-height: max(42px, var(--action-height));
}
@media (max-width: 640px) {
  .library {
    gap: 8px;
  }
  .library-tabs {
    gap: 0;
    justify-content: space-between;
  }
  .library-tabs button,
  .manage-link {
    font-size: var(--action-font-size);
    gap: var(--action-icon-gap);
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
    font-size: var(--action-font-compact);
  }
  .library-tabs svg {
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
  min-width: 0;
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
.sections {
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
