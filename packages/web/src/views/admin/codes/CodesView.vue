<script setup lang="ts">
import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { codes, disable } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
import PageStatus from '@/modules/admin/PageStatus.vue'
import IssueDialog from './components/IssueDialog.vue'
import RecordsDialog from './components/RecordsDialog.vue'
import { status } from './code'
const { rows, loading, error, cursor, next, reset } = useRecords(codes)
const { busy, error: failure, run } = useAction()
const issuing = ref(false),
  selected = ref('')
async function stop(id: string) {
  if (await ask('确认停用？已经领取的积分不受影响。', '停用兑换码'))
    run(async () => {
      await disable(id)
      reset()
    })
}
const ask = useConfirm()
</script>
<template>
  <div class="admin-row">
    <h2>兑换码管理</h2>
    <button class="quiet" @click="issuing = true">＋ 创建兑换码</button>
  </div>
  <p v-if="failure" role="alert">{{ failure }}</p>
  <div class="admin-row admin-entry" v-for="row in rows" :key="row.id">
    <div class="grow">
      <strong>{{ row.maskedCode }}</strong>
      · {{ row.points }} 积分
      <small>
        已领取 {{ row.used }} / {{ row.maxUses }} · 每人 {{ row.perUser }} 次 · 到期
        {{ new Date(row.expiresAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) }}（北京）
      </small>
    </div>
    <span>{{ status(row) }}</span>
    <button class="quiet" @click="selected = row.id">领取记录</button>
    <button :disabled="busy || status(row) !== '可领取'" @click="stop(row.id)">停用</button>
  </div>
  <PageStatus :loading :error :cursor :empty="!rows.length" @next="next" />
  <IssueDialog v-if="issuing" @issued="reset" @close="issuing = false" />
  <RecordsDialog v-if="selected" :id="selected" @close="selected = ''" />
</template>
