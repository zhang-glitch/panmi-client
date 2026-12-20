<script setup lang="ts">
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
import { newBoard } from './boards'
const state = useSection('rankings')
const { value, current } = state
const editing = ref<Board>(),
  content = ref('')
const boards = computed(() => value.value!.githubBoards)
function apply(item: Board) {
  const index = boards.value.findIndex((b) => b.id === item.id)
  if (index < 0) boards.value.push(item)
  else boards.value[index] = item
  editing.value = undefined
}
async function remove(index: number) {
  if (await ask('从草稿删除榜单？保存后生效。', '删除榜单')) {
    boards.value.splice(index, 1)
    boards.value.forEach((v, i) => (v.order = i + 1))
  }
}
const ask = useConfirm()
</script>
<template>
  <ConfigPanel :state>
    <template v-if="value">
      <RouterLink to="/admin/tools">‹ 工具库配置</RouterLink>
      <div class="admin-row">
        <h2>GitHub 榜单</h2>
        <button class="quiet" :disabled="boards.length >= 20" @click="editing = newBoard(boards)">
          ＋ 新增榜单
        </button>
      </div>
      <p class="hint">最多 20 项。默认模板用于首次访问，内容维护独立保存。</p>
      <OrderedList :items="boards" :identify="(x) => x.id" @change="value.githubBoards = $event">
        <template #default="{ row, index }">
          <div class="admin-row grow">
            <div class="grow">
              <strong>{{ row.name }}</strong>
              <small>{{ templates[row.template as Template] }}</small>
            </div>
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'显示榜单 ' + row.name" />
              显示
            </label>
            <button @click="editing = row">编辑</button>
            <button
              :disabled="!current!.data.githubBoards?.some((b) => b.id === row.id)"
              @click="content = row.id"
            >
              内容维护
            </button>
            <button v-if="row.source !== 'trending'" @click="remove(index)">删除</button>
          </div>
        </template>
      </OrderedList>
      <BoardDialog
        v-if="editing"
        :board="editing"
        :others="boards.filter((b) => b.id !== editing!.id)"
        @close="editing = undefined"
        @apply="apply"
      />
      <ContentDialog v-if="content" :board="content" @close="content = ''" />
    </template>
  </ConfigPanel>
</template>
