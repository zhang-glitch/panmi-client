<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import IconButton from '@/components/IconButton.vue'
import CreateAction from '@/modules/admin/CreateAction.vue'
import AppInput from '@/components/AppInput.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { useConfirm } from '@/components/useConfirm'
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import type { Category } from '@/api/admin/config'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import SubmissionSettings from './SubmissionSettings.vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
const state = useSection('tools')
const { value, changed } = state
const { categoryCode: code, categoryName: label } = state
const settings = ref(false)
const submissionDirty = computed(() =>
  changed((v) => [v.dailySubmitLimit, v.suggestedTags, v.urlBlacklist]),
)
const adding = ref(!!state.pending.value)
const entry = ref<InstanceType<typeof AppInput>>()
const list = ref<HTMLElement>()
const editing = ref('')
let original = ''
const duplicate = computed(() => value.value?.categories.some((row) => row.code === code.value))
async function closeEntry(event: Event) {
  if (event instanceof KeyboardEvent && event.isComposing) return
  if (state.pending.value && !(await ask('当前填写的分类将不会加入草稿。', '放弃添加', '继续编辑')))
    return
  cancelAdd()
}
function cancelAdd() {
  code.value = label.value = ''
  adding.value = false
}
async function startAdd() {
  adding.value = true
  await nextTick()
  entry.value?.focus()
}
async function rename(row: Category) {
  if (editing.value && !value.value?.categories.find((c) => c.code === editing.value)?.label) {
    list.value?.querySelector<HTMLInputElement>('.rename input')?.focus()
    return
  }
  original = row.label
  editing.value = row.code
  await nextTick()
  list.value?.querySelector<HTMLInputElement>('.rename input')?.select()
}
async function finish(row: Category, cancel = false) {
  if (cancel) row.label = original
  if (!row.label) {
    list.value?.querySelector<HTMLInputElement>('.rename input')?.reportValidity()
    return
  }
  editing.value = ''
  await nextTick()
  list.value
    ?.querySelectorAll<HTMLButtonElement>('.rename-start')
    [value.value!.categories.indexOf(row)]?.focus({ preventScroll: true })
}
function handleRename(event: KeyboardEvent, row: Category) {
  if (event.isComposing) return
  event.preventDefault()
  void finish(row, event.key === 'Escape')
}
// 返回工具库时，空名称仍需保持可编辑，避免草稿绕过必填校验。
watch(
  value,
  (draft) => {
    const incomplete = draft?.categories.find((row) => !row.label)
    editing.value = incomplete?.code ?? ''
    if (incomplete)
      original =
        state.current.value?.data.categories?.find((row) => row.code === incomplete.code)?.label ??
        incomplete.code
    adding.value = !!state.pending.value
  },
  { immediate: true },
)
async function remove(target: Category) {
  if (await ask('从草稿移除“' + target.label + '”？保存后生效。有引用时请改为停用。', '删除分类')) {
    const rows = value.value!.categories
    // 等待确认期间可能已重排或重置草稿，不能按旧序号删除另一分类。
    const position = rows.findIndex((row) => row.code === target.code)
    if (position < 0 || rows.length === 1) return
    if (target.code === editing.value) editing.value = ''
    rows.splice(position, 1)
    rows.forEach((row, i) => (row.order = i + 1))
  }
}
async function add() {
  if (!label.value || !code.value || duplicate.value) return
  const rows = value.value!.categories
  rows.push({
    code: code.value,
    label: label.value,
    enabled: true,
    order: rows.length + 1,
  })
  cancelAdd()
  await nextTick()
  list.value?.querySelector<HTMLElement>('.ordered-item:last-child .handle')?.focus()
}
const ask = useConfirm()
</script>
<template>
  <ConfigPanel
    title="工具库配置"
    :state
    :invalid="value?.categories.length === 0 ? '请至少保留一个工具分类' : ''"
  >
    <template #actions>
      <RouterLink to="/admin/rankings">
        <AppIcon name="github" :size="16" />
        GitHub 榜单
      </RouterLink>
      <RouterLink to="/admin/review">
        工具管理
        <AppIcon name="arrow" :size="16" />
      </RouterLink>
    </template>
    <template #default>
      <div v-if="value" class="categories" ref="list">
        <label class="intro-field">
          <strong>工具库简介</strong>
          <AppInput
            v-model.trim="value.libraryIntro"
            :class="{ 'near-limit': value.libraryIntro.length >= 54 }"
            aria-label="工具库简介"
            maxlength="60"
            show-word-limit
            placeholder="留空时隐藏简介"
          />
        </label>
        <div class="admin-row category-tools">
          <div class="category-meta">
            <div class="guided-heading">
              <h3 tabindex="-1" :aria-invalid="!value.categories.length">工具分类</h3>
              <ConfigHelp topic="tools" term="分类标识与名称" />
            </div>
            <small>
              已启用 {{ value.categories.filter((row) => row.enabled).length }} /
              {{ value.categories.length }}
            </small>
          </div>
          <div class="admin-row">
            <button class="quiet" @click="settings = true">
              <AppIcon name="admin" :size="16" />
              <span>
                投稿设置
                <template v-if="submissionDirty">· 未保存</template>
              </span>
            </button>
            <CreateAction v-if="!adding" @click="startAdd">新增分类</CreateAction>
          </div>
        </div>
        <form v-if="adding" class="pending-entry" @keydown.esc="closeEntry" @submit.prevent="add">
          <label>
            <span class="required-label">分类标识</span>
            <AppInput
              ref="entry"
              :aria-invalid="duplicate || undefined"
              :aria-describedby="duplicate ? 'category-duplicate' : undefined"
              aria-label="分类标识"
              class="grow"
              required
              maxlength="32"
              pattern="[a-z0-9_\-]+"
              validation-hint="仅可用小写英文、数字、_ 和 -"
              placeholder="例如 design"
              v-model.trim="code"
            />
            <span id="category-duplicate" class="input-problem" role="alert" v-if="duplicate">
              分类标识已存在
            </span>
          </label>
          <label>
            <span class="required-label">分类名称</span>
            <AppInput
              aria-label="分类名称"
              required
              maxlength="32"
              placeholder="例如 设计素材"
              v-model.trim="label"
            />
          </label>
          <button type="button" class="quiet" @click="closeEntry">取消</button>
          <button class="primary" :disabled="!code || !label || duplicate">添加到草稿</button>
        </form>

        <div class="category-labels" aria-hidden="true">
          <span>排序</span>
          <span>分类名称</span>
          <span>标识</span>
          <span>启用</span>
          <span>操作</span>
        </div>
        <OrderedList
          :items="value.categories"
          :identify="(x) => x.code"
          @change="value.categories = $event"
        >
          <template #default="{ row }">
            <div class="category-info">
              <div v-if="editing === row.code">
                <AppInput
                  class="rename"
                  :aria-label="'分类名称（' + row.code + '）'"
                  required
                  pattern=".*\S.*"
                  maxlength="32"
                  v-model.trim="row.label"
                  @keydown.enter.esc="handleRename($event, row)"
                />
              </div>
              <strong v-else :class="{ muted: !row.enabled }">{{ row.label }}</strong>
              <code>{{ row.code }}</code>
            </div>
            <AppSwitch v-model="row.enabled" :aria-label="'启用分类 ' + row.label" />
            <ActionGroup class="category-actions">
              <template v-if="editing === row.code">
                <IconButton aria-label="完成编辑" title="完成编辑" @click="finish(row)">
                  <AppIcon name="check" :size="18" />
                </IconButton>
                <IconButton aria-label="取消编辑" title="取消编辑" @click="finish(row, true)">
                  <AppIcon name="close" :size="17" />
                </IconButton>
              </template>
              <template v-else>
                <IconButton
                  class="rename-start"
                  :aria-label="'编辑 ' + row.label"
                  title="编辑名称"
                  @click="rename(row)"
                >
                  <AppIcon name="edit" :size="17" />
                </IconButton>
                <IconButton
                  danger
                  class="remove-category"
                  :aria-label="'删除 ' + row.label"
                  title="删除分类"
                  :disabled="value.categories.length === 1"
                  @click="remove(row)"
                >
                  <AppIcon name="trash" :size="17" />
                </IconButton>
              </template>
            </ActionGroup>
          </template>
        </OrderedList>
      </div>
      <SubmissionSettings v-if="value && settings" :data="value" @close="settings = false" />
    </template>
  </ConfigPanel>
</template>
<style scoped>
.categories {
  --sort: 92px;
  --switch: 70px;
  --actions: 96px;
  --gap: 12px;
}
.intro-field {
  display: grid;
  gap: 8px;
  margin-bottom: 12px;
}
.category-tools {
  margin-bottom: 14px;
}
.category-tools h3 {
  font-size: 16px;
  margin: 0;
}
.category-tools small {
  display: block;
  font-size: 13px;
  color: var(--muted);
}
.category-tools .admin-row button {
  gap: 5px;
}
.category-tools .admin-row {
  gap: var(--action-gap);
}
@media (max-width: 720px) {
  .category-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    column-gap: 6px;
    min-height: 32px;
  }
  .category-meta .guided-heading {
    margin-right: 0;
  }
  /* 展开后只剩投稿设置，数量可换到标题下方，按钮仍靠右。 */
  .category-tools:has(.admin-row > :only-child) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
  }
}
@media (max-width: 550px) {
  .category-tools .admin-row:has(.create-action) {
    display: grid;
    flex: auto;
    min-width: 0;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
  }
  .category-tools .quiet span {
    word-break: keep-all;
    text-wrap: balance;
  }
  .category-tools .admin-row button {
    min-width: 0;
    white-space: normal;
    padding: 0 6px;
    font-size: var(--action-font-compact);
  }
}

.category-labels,
.categories :deep(.ordered-item) {
  display: grid;
  align-items: center;
  gap: var(--gap);
}
.category-labels {
  grid-template-columns: var(--sort) 1.4fr 1fr var(--switch) var(--actions);
  padding: 9px 0;
  color: var(--muted);
  font-size: 13px;
  background: var(--bg);
  border-radius: 9px;
}
.category-labels span:first-child,
.category-labels span:nth-last-child(-n + 2) {
  text-align: center;
}
.categories :deep(.ordered-item) {
  grid-template-columns: 28px calc(var(--sort) - 28px - var(--gap)) minmax(0, 1fr) var(--switch) var(
      --actions
    );
  padding: 7px 0;
}
.categories :deep(.ordered-item:first-child) {
  border: 0;
}
.categories :deep(.ordered-item > .app-select) {
  width: 100%;
}
.categories :deep(.ordered-item .el-select__wrapper:not(:hover, :focus-within)) {
  box-shadow: none;
  background: transparent;
}
.categories :deep(.handle) {
  font-size: 21px;
  color: var(--muted);
}
.categories :deep(.app-switch) {
  justify-self: center;
}
.category-info {
  min-width: 0;
  display: grid;
  align-items: center;
  gap: var(--gap);
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
}
.category-info code {
  font-family: Consolas, monospace;
  color: var(--muted);
  font-size: 13px;
}
.category-info strong {
  font-weight: 550;
}
.category-info .muted {
  color: var(--muted);
}
.category-actions {
  display: flex;
  gap: var(--action-tight-gap);
  justify-content: center;
}
.category-actions button {
  width: 40px;
  height: 40px;
  color: var(--muted);
  border-radius: 10px;
}
@media (max-width: 680px) {
  .categories {
    --sort: 74px;
    --gap: 5px;
    --switch: 46px;
    --actions: 96px;
  }
  .category-labels {
    display: none;
  }
  .category-info {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .category-info code {
    font-size: 12px;
  }
  .category-actions button {
    width: 44px;
    height: 44px;
  }

  .category-tools .primary {
    padding: 0 8px;
    font-size: var(--action-font-compact);
  }
  .categories :deep(.ordered-item:has(.rename)) {
    grid-template-columns: 28px 42px 1fr var(--actions);
  }
  .categories :deep(.ordered-item:has(.rename) .category-info) {
    grid-area: 1/1/2/-1;
  }
  .categories :deep(.ordered-item:has(.rename) .app-switch) {
    grid-column: 3;
    grid-row: 2;
    justify-self: end;
  }
  .categories :deep(.ordered-item:has(.rename) .category-actions) {
    grid-column: 4;
    grid-row: 2;
  }
}
@media (max-width: 440px) {
  .categories :deep(.ordered-item:not(:has(.rename))) {
    grid-template-columns: 28px 44px 1fr var(--actions);
    row-gap: 0;
  }
  .categories :deep(.ordered-item:not(:has(.rename)) .category-info) {
    grid-area: 1/1/2/-1;
    display: flex;
    gap: 12px;
  }
  .categories :deep(.ordered-item:not(:has(.rename)) .app-switch) {
    justify-self: end;
  }
}
</style>
