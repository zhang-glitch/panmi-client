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
import EditCodeDialog from './components/EditCodeDialog.vue'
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
function updated(row: Code) {
  rows.value = rows.value.map((item) => (item.id === row.id ? row : item))
  editing.value = undefined
  message.value = '兑换码已更新'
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
  <div class="codes-list" :inert="replacing">
    <article class="admin-sheet code-card" v-for="row in rows" :key="row.id">
      <div class="code-main">
        <div class="code-identity">
          <strong class="masked">{{ row.maskedCode }}</strong>
          <span class="record-status" :class="{ done: status(row) === '可领取' }">{{ status(row) }}</span>
          <button v-if="row.canReveal" class="link quiet" @click="revealing = row">
            <AppIcon name="eye" :size="15" />
            查看码值
          </button>
          <small v-else>历史码未保存完整码值</small>
        </div>
        <div class="code-actions">
          <button class="quiet" :disabled="busy" @click="editing = row">编辑</button>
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
      <dl class="code-facts">
        <div>
          <dt>领取积分</dt>
          <dd><strong>{{ row.points }}</strong> 积分 / 次</dd>
        </div>
        <div>
          <dt>领取限制</dt>
          <dd>
            {{
              row.type === 'single'
                ? '单次'
                : '总 ' + row.maxUses + ' 次 · 每人 ' + row.perUser + ' 次'
            }}
          </dd>
        </div>
        <div>
          <dt>已领取</dt>
          <dd>{{ row.used }} / {{ row.maxUses }}</dd>
        </div>
        <div>
          <dt>到期（北京时间）</dt>
          <dd>{{ formatDateTime(row.expiresAt) }}</dd>
        </div>
      </dl>
    </article>
  </div>
  <PageStatus :loading :error :cursor :empty="!rows.length" @next="next" />
  <IssueDialog v-if="issuing" @issued="refilter" @close="issuing = false" />
  <EditCodeDialog v-if="editing" :row="editing" @close="editing = undefined" @updated="updated" />
  <RevealDialog v-if="revealing" :row="revealing" @close="revealing = undefined" />
  <RecordsDialog v-if="selected" :id="selected" @close="selected = ''" />
</template>
<style scoped>
.codes-head {
  margin-bottom: 12px;
}
.codes-list {
  display: grid;
  gap: 10px;
}
.code-card {
  padding: 14px 18px;
}
.code-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  flex-wrap: wrap;
}
.code-identity,
.code-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.code-identity small {
  color: var(--muted);
  font-size: 12px;
}
.masked {
  font:
    600 16px/1.4 Consolas,
    monospace;
  letter-spacing: 0.04em;
}
.code-actions button {
  min-height: 36px;
}
.code-actions .quiet {
  background: var(--weak);
}
.code-actions .danger {
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
}
.code-facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px 14px;
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: var(--edge);
}
.code-facts dt {
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 2px;
}
.code-facts dd {
  margin: 0;
  font-size: 13px;
  color: var(--secondary);
  overflow-wrap: anywhere;
}
.code-facts dd strong {
  color: var(--ink);
}
@media (max-width: 820px) {
  .code-card {
    padding: 12px 14px;
  }
  .code-facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
