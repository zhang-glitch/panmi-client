<script setup lang="ts">
import CreateAction from '@/modules/admin/CreateAction.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { useConfirm } from '@/components/useConfirm'
import { ref, computed } from 'vue'
import type { Board } from '@/api/admin/config'
import { templates, type Template } from '@/modules/github/ranking'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
import BoardDialog from './components/BoardDialog.vue'
import ContentDialog from './components/ContentDialog.vue'
import { newBoard, queryOf } from './boards'
const state = useSection('rankings')
const { value, current } = state
const editing = ref<Board>(),
  content = ref('')
const boards = computed(() => value.value!.githubBoards)
const issue = computed(() => {
  if (!value.value) return
  if (boards.value.length > 20) return { message: '榜单最多 20 个，请移除多余的榜单' }
  const names = new Set<string>()
  const queries = new Set<string>()
  for (const { id, name, url, source } of boards.value) {
    if (names.has(name)) return { id, message: '榜单名称重复，请修改「' + name + '」' }
    names.add(name)
    const query = source !== 'trending' && url && queryOf(url)
    if (query && queries.has(query)) return { id, message: '「' + name + '」的查询与其他榜单重复' }
    if (query) queries.add(query)
  }
})
function apply(item: Board) {
  const index = boards.value.findIndex((b) => b.id === item.id)
  if (index < 0) boards.value.push(item)
  else boards.value[index] = item
  editing.value = undefined
}
async function remove(id: string) {
  if (await ask('从草稿删除榜单？保存后生效。', '删除榜单')) {
    // 弹窗确认时列表顺序可能已变化，不能把旧序号对应的其他榜单删除。
    value.value!.githubBoards = boards.value
      .filter((board) => board.id !== id)
      .map((board, i) => ({ ...board, order: i + 1 }))
  }
}
const ask = useConfirm()
</script>
<template>
  <ConfigPanel :state title="GitHub 榜单" :invalid="issue?.message">
    <template #actions><RouterLink to="/admin/tools">返回工具库配置</RouterLink></template>
    <template #default>
      <template v-if="value">
        <div class="admin-row">
          <p class="hint" tabindex="-1" :aria-invalid="boards.length > 20">
            榜单 {{ boards.length }} / 20
          </p>
          <CreateAction :disabled="boards.length >= 20" @click="editing = newBoard(boards)">
            新增榜单
          </CreateAction>
        </div>
        <OrderedList
          class="boards"
          :items="boards"
          :identify="(x) => x.id"
          @change="value.githubBoards = $event"
        >
          <template #default="{ row }">
            <div class="board-title">
              <strong>{{ row.name }}</strong>
              <small>{{ templates[row.template as Template] }}</small>
            </div>
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'显示榜单 ' + row.name" />
            </label>
            <div class="board-actions">
              <button class="row-action" :aria-invalid="issue?.id === row.id" @click="editing = row">
                编辑
              </button>
              <button
                class="row-action"
                :disabled="!current!.data.githubBoards?.some((b) => b.id === row.id)"
                @click="content = row.id"
              >
                内容维护
              </button>
              <button
                class="remove row-action danger"
                v-if="row.source !== 'trending'"
                @click="remove(row.id)"
              >
                删除
              </button>
            </div>
          </template>
        </OrderedList>
        <BoardDialog
          v-if="editing"
          :board="editing"
          :creating="!boards.includes(editing)"
          :others="boards.filter((b) => b.id !== editing!.id)"
          @close="editing = undefined"
          @apply="apply"
        />
        <ContentDialog v-if="content" :board="content" @close="content = ''" />
      </template>
    </template>
  </ConfigPanel>
</template>

<style scoped>
.boards :deep(.ordered-item) {
  gap: 12px;
}
.boards :deep(.el-select__wrapper:not(:hover, :focus-within)) {
  box-shadow: none;
  background: transparent;
}
.board-title {
  flex: 1;
  min-width: 0;
}
.board-title small {
  color: var(--muted);
}
.board-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.boards .board-actions button {
  min-height: 36px;
  padding-inline: 11px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 9px;
}
.board-actions .remove:enabled {
  color: var(--error);
}
@media (max-width: 768px) {
  .boards :deep(.ordered-item) {
    display: grid;
    grid-template-columns: 26px 50px minmax(0, 1fr) auto;
    gap: 4px 8px;
  }
  .boards .switch {
    grid-area: 1/4/2/5;
    white-space: nowrap;
    flex-direction: row-reverse;
    gap: 7px;
    font-size: 13px;
  }
  .board-title {
    grid-area: 1/1/2/4;
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .board-title small {
    margin: 0;
  }
  .board-actions {
    grid-area: 2/3/3/-1;
    display: flex;
    justify-content: flex-end;
    gap: 5px;
  }
  .boards .board-actions button {
    min-height: 40px;
    padding-inline: 7px;
  }
}
@media (max-width: 355px) {
  .board-actions {
    gap: 3px;
  }
  .boards .board-actions button {
    padding-inline: 4px;
    font-size: 12px;
  }
}
</style>
