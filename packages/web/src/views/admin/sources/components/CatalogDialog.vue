<script setup lang="ts">
import { ref } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import type { Catalog } from '@/api/admin/config'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { groups } from '../composables/useSources'
defineProps<{ preview: Catalog; busy: boolean }>()
const reason = defineModel<string>({ required: true })
const emit = defineEmits<{ close: []; action: [name: string] }>()
const pending = ref('')
function apply(name: string) {
  pending.value = name
  emit('action', name)
}
const kinds: Record<string, string> = {
  added: '新增',
  changed: '更名',
  removed: '下架',
  preserved: '保留',
  unsupported: '未支持',
  conflict: '同名冲突，保留自定义项',
}
</script>
<template>
  <FormDialog title="检查更新" :dirty="!!reason" :busy @close="$emit('close')">
    <section class="catalog-changes">
      <strong>{{ preview.currentVersion || '尚未同步' }} → {{ preview.catalog.upstreamVersion }}</strong>
      <small>
        上次同步 {{ preview.syncedAt || '暂无' }} · 上次新增 {{ preview.lastAdded.length }} 项
      </small>
      <ul v-if="preview.changes.length">
        <li v-for="entry in preview.changes" :key="entry.group + entry.id">
          <div>
            {{ groups[entry.group] }} · {{ entry.id }}
            <small>{{ kinds[entry.kind] }}</small>
          </div>
          <span :class="{ applied: entry.applied }">{{ entry.applied ? '将更新' : '不修改' }}</span>
        </li>
      </ul>
      <p v-else>暂无目录变更</p>
      <small>下架 {{ preview.unavailable.length }} 项，跳过 {{ preview.skipped.length }} 项</small>
    </section>
    <label class="catalog-reason" v-if="preview.pending || preview.canRollback">
      <span class="required-label">操作原因</span>
      <AppInput
        required
        :disabled="busy"
        v-model.trim="reason"
        maxlength="500"
        placeholder="填写同步或回退的原因"
      />
    </label>
    <div v-if="preview.pending || preview.canRollback" class="dialog-actions">
      <ActionButton
        v-if="preview.canRollback"
        :busy="busy && pending === 'rollback'"
        class="quiet"
        :disabled="!reason || busy"
        @click="apply('rollback')"
      >
        回退
      </ActionButton>
      <ActionButton
        v-if="preview.pending"
        :busy="busy && pending === 'sync'"
        class="primary"
        :disabled="!reason || busy"
        @click="apply('sync')"
      >
        确认同步
      </ActionButton>
    </div>
  </FormDialog>
</template>
<style scoped>
.admin-shell .admin-dialog label.catalog-reason {
  display: grid;
  gap: 7px;
  margin-block: 16px;
}
.catalog-changes {
  display: grid;
  gap: 6px;
  overflow-wrap: anywhere;
}
.catalog-changes strong {
  font:
    600 15px/1.5 Consolas,
    monospace;
}
.catalog-changes ul {
  border-radius: 12px;
  padding: 0 14px;
  margin: 6px 0;
  background: var(--bg);
}
.catalog-changes li {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding-block: 10px;
}
.catalog-changes li + li {
  border-top: var(--edge);
}
.catalog-changes small {
  display: block;
  color: var(--muted);
}
.catalog-changes li span {
  font-size: 13px;
  white-space: nowrap;
  color: var(--muted);
}
.catalog-changes li .applied {
  color: var(--accent);
}
</style>
