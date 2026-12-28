<script setup lang="ts">
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import { formatDateTime } from '@/utils/format'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useConfirm } from '@/components/useConfirm'
import { ref } from 'vue'
import { useCopy } from '@/components/useCopy'
import { codes, disable, revealCode, type Code } from '@/api/admin/codes'
import { useRecords } from '@/modules/records/useRecords'
import { useAction } from '@/modules/admin/useAction'
import { useFormError } from '@/modules/admin/useFormError'
import PageStatus from '@/modules/admin/PageStatus.vue'
import CodeEditor from './components/CodeEditor.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import CodeValue from './components/CodeValue.vue'
import RecordsDialog from './components/RecordsDialog.vue'
import { status } from './code'
const { rows, loading, error, cursor, replacing, next, refilter } = useRecords(codes)
const { busy, error: failure, run } = useAction()
const header = ref<HTMLElement>()
useFormError(() => failure.value, header)
const { copied, copy, manual, reset } = useCopy()
const copying = ref('')
function copyCode(row: Code) {
  run(async (signal) => {
    copying.value = row.id
    try {
      const { code } = await revealCode(row.id, signal)
      if (signal.aborted) return
      await copy(code, row.id)
    } finally {
      copying.value = ''
    }
  })
}
const issuing = ref(false),
  selected = ref('')
const stopping = ref('')
const message = ref('')
const editing = ref<Code>()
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
  <div ref="header" class="admin-row codes-head">
    <div class="guided-heading">
      <h2>兑换码管理</h2>
      <ConfigHelp topic="codes" />
    </div>
    <button class="primary" @click="issuing = true">＋ 创建兑换码</button>
  </div>
  <SuccessFeedback v-model="message" />
  <div class="codes-list" :inert="replacing">
    <article class="code-card" v-for="row in rows" :key="row.id">
      <div class="code-main">
        <div class="code-identity">
          <strong class="masked">{{ row.maskedCode }}</strong>
          <ActionButton
            v-if="row.canReveal"
            class="copy-code"
            :class="{ copied: copied === row.id }"
            :disabled="busy"
            :busy="copying === row.id"
            :aria-label="copied === row.id ? '已复制' : '复制码值'"
            :title="copied === row.id ? '已复制' : '复制码值'"
            @click="copyCode(row)"
          >
            <AppIcon :name="copied === row.id ? 'check' : 'copy'" :size="17" />
          </ActionButton>
          <span class="record-status" :class="{ done: status(row) === '可领取' }">
            {{ status(row) }}
          </span>
          <small v-if="!row.canReveal">历史码未保存完整码值</small>
        </div>
        <div class="code-actions">
          <button class="quiet" :disabled="busy" @click="editing = row">编辑</button>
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
          <dd>
            <strong>{{ row.points }}</strong>
            积分 / 次
          </dd>
        </div>
        <div>
          <dt>领取次数</dt>
          <dd>
            {{ row.maxUses ? row.maxUses + ' 次' : '不限次数' }}
            <template v-if="row.perUser !== row.maxUses">· 每人 {{ row.perUser }} 次</template>
          </dd>
        </div>
        <div>
          <dt><button class="link records" @click="selected = row.id">领取记录</button></dt>
          <dd>
            {{ row.used }}
            <template v-if="row.maxUses">/ {{ row.maxUses }}</template>
            <template v-else>次</template>
          </dd>
        </div>
        <div>
          <dt>到期（北京时间）</dt>
          <dd>{{ formatDateTime(row.expiresAt) }}</dd>
        </div>
      </dl>
    </article>
  </div>
  <PageStatus :loading :error :cursor :empty="!rows.length" @next="next" />
  <CodeEditor v-if="issuing" @issued="refilter" @close="issuing = false" />
  <CodeEditor v-if="editing" :row="editing" @close="editing = undefined" @updated="updated" />
  <FormDialog v-if="manual" title="手动复制" @close="reset">
    <p>浏览器未允许自动复制，请选中下方码值复制。</p>
    <CodeValue :code="manual" />
  </FormDialog>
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
  padding: 18px 0;
  border-top: var(--edge);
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
  padding: 12px 16px;
  background: var(--bg);
  border-radius: 10px;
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
.code-facts > div {
  position: relative;
}
.code-facts dt button.records {
  min-height: 0;
  font: inherit;
}
/* 将记录入口扩展至整格，避免触控热区撑高标题行。 */
.records::before {
  content: '';
  position: absolute;
  inset: -2px -5px;
  min-height: 40px;
  border-radius: 6px;
}
.records::after {
  content: ' →';
}
.records:hover::before {
  background: color-mix(in srgb, var(--accent) 7%, transparent);
}
.code-facts dd strong {
  color: var(--ink);
}
.code-identity .copy-code {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  margin-inline: -6px -4px;
  padding: 0;
  color: var(--accent);
  background: transparent;
  border-radius: 9px;
}
.copy-code:enabled:hover,
.copy-code:focus-visible {
  background: var(--tint);
}
.code-identity .copy-code.copied {
  color: var(--teal);
  background: color-mix(in srgb, var(--teal) 10%, transparent);
}
@media (max-width: 820px) {
  .code-identity .copy-code {
    width: 40px;
    height: 40px;
  }
  .code-card {
    padding: 12px 0;
  }
  .code-facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
