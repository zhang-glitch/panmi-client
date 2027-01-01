<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import ActionLink from '@/components/ActionLink.vue'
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
const { rows: loaded, loading, replacing, error: listError, cursor, paged, next } = list
function submitSearch() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  search()
}
</script>
<template>
  <FormDialog :error title="仓库内容维护" :busy :dirty @close="$emit('close')">
    <template v-if="draft">
      <section class="repo-context">
        <div class="admin-row">
          <strong>{{ draft.fullName }}</strong>
          <small>当前选择 · {{ draft.hidden ? '屏蔽' : '展示' }}</small>
        </div>
        <p>原文 · {{ draft.description || '暂无原文' }}</p>
        <a
          v-if="/^[\w-]+\/[\w.-]+$/.test(draft.fullName)"
          :href="'https://github.com/' + draft.fullName"
          target="_blank"
          rel="noopener noreferrer"
        >
          查看仓库 ↗
        </a>
      </section>
      <GuidedField topic="rankings" label="用途短句" term="内容维护" v-slot="{ id }">
        <AppInput
          :id
          maxlength="40"
          v-model="draft.usage"
          :disabled="busy"
          placeholder="留空时使用仓库原文"
        />
        <button class="link original" @click="draft.usage = null" :disabled="busy || !draft.usage">
          使用原文
        </button>
      </GuidedField>
      <div v-if="latest" class="repo-context">
        <strong>版本冲突</strong>
        <p>最新用途 · {{ latest.usage || '使用原文' }} · {{ latest.hidden ? '屏蔽' : '展示' }}</p>
        <button class="quiet" @click="resolve(false)">载入最新</button>
        <button class="quiet" @click="resolve(true)">保留输入</button>
      </div>
      <ActionGroup class="dialog-actions">
        <button class="quiet" :disabled="busy" @click="draft = undefined">取消</button>
        <ActionButton :busy class="primary" :disabled="busy || !!latest" @click="save">
          独立保存
        </ActionButton>
      </ActionGroup>
    </template>
    <template v-else>
      <form class="admin-row" @submit.prevent="submitSearch">
        <AppInput
          class="grow"
          type="search"
          dismiss-on-enter
          placeholder="作者或仓库全名"
          v-model.trim="query"
        />
        <button class="quiet">查询</button>
      </form>
      <div class="repo-filters">
        <small>已加载 {{ loaded.length }} 条，仅筛选已加载记录</small>
        <button
          v-for="tab in ['全部', '已改用途', '已屏蔽']"
          :key="tab"
          class="chip"
          :aria-pressed="filter === tab"
          @click="filter = tab"
        >
          {{ tab }}
        </button>
      </div>
      <div
        class="admin-row admin-entry repo-entry"
        :inert="replacing"
        v-for="row in rows"
        :key="row.repoId || row.fullName"
      >
        <div class="grow">
          <span class="repo-name" :title="row.fullName">{{ row.fullName }}</span>
          <small class="repo-summary" :title="row.usage ?? undefined">{{ row.usage }}</small>
        </div>
        <ActionGroup class="repo-actions">
          <ActionLink @click="edit(row)">改用途</ActionLink>
          <ActionLink :danger="!row.hidden" @click="toggle(row)">
            {{ row.hidden ? '恢复' : '屏蔽' }}
          </ActionLink>
        </ActionGroup>
      </div>
      <PageStatus :loading :error="listError" :cursor :paged :empty="!rows.length" @next="next" />
    </template>
  </FormDialog>
</template>
<style scoped>
.repo-context {
  padding: 14px 16px;
  background: var(--bg);
  border-radius: 12px;
  overflow-wrap: anywhere;
}
.repo-context strong {
  font-size: 16px;
}
.repo-context a {
  font-size: 13px;
  color: var(--accent);
}
.original {
  justify-self: end;
  font-size: 13px;
}
.repo-entry small {
  color: var(--muted);
}
.repo-filters small {
  display: block;
  color: var(--muted);
  margin-bottom: 8px;
}
.repo-entry .grow {
  min-width: 0;
  flex: 1;
}
.repo-entry .repo-actions {
  flex-wrap: nowrap;
  gap: var(--action-tight-gap);
}
.repo-entry {
  margin-top: 0;
}
@media (max-width: 480px) {
  .repo-entry .grow {
    flex-basis: 100%;
  }
  .repo-entry .repo-actions {
    margin-left: auto;
  }
}
.repo-entry:last-of-type {
  margin-bottom: 16px;
}
</style>
