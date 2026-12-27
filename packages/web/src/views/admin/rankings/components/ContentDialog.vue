<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import { useContent } from '../composables/useContent'
import FormDialog from '@/modules/admin/FormDialog.vue'
import PageStatus from '@/modules/admin/PageStatus.vue'
const props = defineProps<{ board: string }>()
defineEmits<{ close: [] }>()
const {
  query,
  filter,
  search,
  list,
  rows,
  edit,
  save,
  draft,
  latest,
  dirty,
  error,
  busy,
  resolve,
  toggle,
} = useContent(props.board)
const { rows: loaded, loading, replacing, error: listError, cursor, next } = list
</script>
<template>
  <FormDialog title="仓库内容维护" :busy :dirty @close="$emit('close')">
    <template v-if="draft">
      <strong>{{ draft.fullName }}</strong>
      <p>原文 · {{ draft.description || '接口未返回原文，可打开仓库查看' }}</p>
      <a
        v-if="/^[\w-]+\/[\w.-]+$/.test(draft.fullName)"
        :href="'https://github.com/' + draft.fullName"
        target="_blank"
        rel="noopener noreferrer"
      >
        查看仓库
      </a>
      <GuidedField topic="rankings" label="用途短句" term="内容维护" v-slot="{ id }">
        <AppInput :id maxlength="40" v-model="draft.usage" :disabled="busy" />
      </GuidedField>
      <button @click="draft.usage = null" :disabled="busy">使用原文</button>
      <p>当前选择 · {{ draft.hidden ? '屏蔽' : '展示' }}</p>
      <div v-if="latest">
        <strong>版本冲突</strong>
        <p>最新用途 · {{ latest.usage || '使用原文' }} · {{ latest.hidden ? '屏蔽' : '展示' }}</p>
        <button class="quiet" @click="resolve(false)">载入最新</button>
        <button class="quiet" @click="resolve(true)">保留输入</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="admin-row">
        <button :disabled="busy" @click="draft = undefined">取消</button>
        <ActionButton :busy class="primary" :disabled="busy || !!latest" @click="save">
          独立保存
        </ActionButton>
      </div>
    </template>
    <template v-else>
      <form class="admin-row" @submit.prevent="search">
        <AppInput type="search" placeholder="作者或仓库全名" v-model.trim="query" />
        <button class="quiet">查询</button>
      </form>
      <p>已加载 {{ loaded.length }} 条，仅筛选已加载记录</p>
      <button
        v-for="tab in ['全部', '已改用途', '已屏蔽']"
        :key="tab"
        class="chip"
        :aria-pressed="filter === tab"
        @click="filter = tab"
      >
        {{ tab }}
      </button>
      <div
        class="admin-row admin-entry"
        :inert="replacing"
        v-for="row in rows"
        :key="row.repoId || row.fullName"
      >
        <div class="grow">
          {{ row.fullName }}
          <small>{{ row.usage }}</small>
        </div>
        <button @click="edit(row)">改用途</button>
        <button @click="toggle(row)">{{ row.hidden ? '恢复' : '屏蔽' }}</button>
      </div>
      <PageStatus :loading :error="listError" :cursor :empty="!rows.length" @next="next" />
    </template>
  </FormDialog>
</template>
