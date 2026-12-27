<script setup lang="ts">
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import { formatDateTime } from '@/utils/format'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { codes, disable, type Code } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
import PageStatus from '@/modules/admin/PageStatus.vue'
import IssueDialog from './components/IssueDialog.vue'
import PointsDialog from './components/PointsDialog.vue'
import RevealDialog from './components/RevealDialog.vue'
import RecordsDialog from './components/RecordsDialog.vue'
import { status } from './code'
const { rows, loading, error, cursor, replacing, next, refilter } = useRecords(codes)
const { busy, error: failure, run } = useAction()
const issuing = ref(false),
  selected = ref('')
const stopping = ref('')
const message = ref('')
const editing = ref<Code>()
const revealing = ref<Code>()
function updated(points: number) {
  const id = editing.value!.id
  rows.value = rows.value.map((row) => (row.id === id ? { ...row, points } : row))
  editing.value = undefined
  message.value = '领取积分已修改'
}
async function stop(id: string) {
  if (await ask('确认停用？已经领取的积分不受影响。', '停用兑换码'))
    await run(async () => {
      stopping.value = id
      try {
        await disable(id)
        message.value = '兑换码已停用'
        await refilter()
      } finally {
        stopping.value = ''
      }
    })
}
const ask = useConfirm()
</script>
<template>
  <div class="admin-row codes-head">
    <div class="guided-heading">
      <h2>兑换码管理</h2>
      <ConfigHelp topic="codes" />
    </div>
    <button class="primary" @click="issuing = true">＋ 创建兑换码</button>
  </div>
  <p v-if="failure" role="alert">{{ failure }}</p>
  <SuccessFeedback v-model="message" />
  <div class="admin-entry code-item" :inert="replacing" v-for="row in rows" :key="row.id">
    <div>
      <div class="record-title">
        <strong class="masked">{{ row.maskedCode }}</strong>
        <span class="record-status" :class="{ done: status(row) === '可领取' }">{{ status(row) }}</span>
        <button v-if="row.canReveal" class="link" @click="revealing = row">
          <AppIcon name="eye" :size="16" />
          查看码值
        </button>
        <small v-else>历史码未保存完整码值</small>
      </div>
      <small>{{ formatDateTime(row.expiresAt) }} 到期（北京）</small>
    </div>
    <div>
      <div class="record-title">
        <strong>{{ row.points }} 积分</strong>
        <button class="link" :disabled="busy" @click="editing = row">
          <AppIcon name="edit" :size="15" />
          修改积分
        </button>
      </div>
      <small>已领取 {{ row.used }} / {{ row.maxUses }} · 每人 {{ row.perUser }} 次</small>
    </div>
    <div class="moderation-actions">
      <button class="quiet" @click="selected = row.id">领取记录</button>
      <ActionButton
        v-if="status(row) === '可领取'"
        class="danger"
        :busy="stopping === row.id"
        :disabled="busy"
        @click="stop(row.id)"
      >
        停用
      </ActionButton>
    </div>
  </div>
  <PageStatus :loading :error :cursor :empty="!rows.length" @next="next" />
  <IssueDialog v-if="issuing" @issued="refilter" @close="issuing = false" />
  <PointsDialog v-if="editing" :row="editing" @close="editing = undefined" @updated="updated" />
  <RevealDialog v-if="revealing" :row="revealing" @close="revealing = undefined" />
  <RecordsDialog v-if="selected" :id="selected" @close="selected = ''" />
</template>
<style scoped>
.codes-head {
  margin-bottom: 10px;
}
.code-item {
  display: grid;
  grid-template-columns: 1.3fr 1fr 174px;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 0;
}
.code-item small {
  font-size: 13px;
  color: var(--muted);
}
.masked {
  font:
    600 16px/1.4 Consolas,
    monospace;
  letter-spacing: 0.04em;
}
.code-item .record-title .link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 7px;
  border-radius: 9px;
  font-size: 14px;
  min-height: 36px;
}
.code-item .link:is(:hover, :focus-visible) {
  background: var(--tint);
}
.code-item .danger {
  padding: 0 10px;
}
@media (max-width: 820px) {
  .code-item {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 6px;
  }
  .code-item .record-title .link {
    margin-left: auto;
    min-height: 40px;
  }
  .code-item .moderation-actions {
    justify-content: flex-start;
  }
}
</style>
