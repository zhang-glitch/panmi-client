<script setup lang="ts">
import { formatDateTime } from '@/utils/format'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { codes, disable } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
import PageStatus from '@/modules/admin/PageStatus.vue'
import IssueDialog from './components/IssueDialog.vue'
import RecordsDialog from './components/RecordsDialog.vue'
import { status } from './code'
const { rows, loading, error, cursor, replacing, next, refilter } = useRecords(codes)
const { busy, error: failure, run } = useAction()
const issuing = ref(false),
  selected = ref('')
const stopping = ref('')
const message = ref('')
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
    <h2>兑换码管理</h2>
    <button class="primary" @click="issuing = true">＋ 创建兑换码</button>
  </div>
  <p v-if="failure" role="alert">{{ failure }}</p>
  <SuccessFeedback v-model="message" />
  <div class="admin-entry code-item" :inert="replacing" v-for="row in rows" :key="row.id">
    <div>
      <div class="record-title">
        <strong>{{ row.maskedCode }}</strong>
        <span class="record-status" :class="{ done: status(row) === '可领取' }">{{ status(row) }}</span>
      </div>
      <small>{{ formatDateTime(row.expiresAt) }} 到期（北京）</small>
    </div>
    <div>
      <strong>{{ row.points }} 积分</strong>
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
  <RecordsDialog v-if="selected" :id="selected" @close="selected = ''" />
</template>
<style scoped>
.codes-head {
  margin-bottom: 16px;
}
.code-item {
  display: grid;
  grid-template-columns: 1.3fr 1fr 174px;
  align-items: center;
  gap: 12px;
  padding: 17px 0;
}
.code-item small {
  font-size: 13px;
  color: var(--muted);
}
.code-item .danger {
  padding: 0 10px;
}
@media (max-width: 700px) {
  .code-item {
    grid-template-columns: minmax(0, 1fr);
  }
  .code-item .moderation-actions {
    justify-content: flex-start;
  }
}
</style>
