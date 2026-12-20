<script setup lang="ts">
import { ref } from 'vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import type { Catalog } from '@/api/admin/config'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { groups } from '../composables/useSources'
defineProps<{ preview: Catalog; busy: boolean; error: string }>()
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
    <p>{{ preview.currentVersion || '尚未同步' }} → {{ preview.catalog.upstreamVersion }}</p>
    <small>上次同步 {{ preview.syncedAt || '暂无' }} · 上次新增 {{ preview.lastAdded.length }} 项</small>
    <p v-for="entry in preview.changes" :key="entry.group + entry.id">
      {{ groups[entry.group] }} · {{ entry.id }} · {{ kinds[entry.kind] }} ·
      {{ entry.applied ? '将更新' : '不修改' }}
    </p>
    <p>
      下架 {{ preview.unavailable.length }} 项，跳过
      {{ preview.skipped.length }} 项。回退仅限最近一次同步后没有其他配置修改时。
    </p>
    <label>
      操作原因
      <AppInput v-model.trim="reason" maxlength="500" />
    </label>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="admin-row">
      <ActionButton
        :busy="busy && pending === 'rollback'"
        class="quiet"
        :disabled="!preview.canRollback || !reason || busy"
        @click="apply('rollback')"
      >
        回退
      </ActionButton>
      <ActionButton
        :busy="busy && pending === 'sync'"
        class="primary"
        :disabled="!preview.pending || !reason || busy"
        @click="apply('sync')"
      >
        确认同步
      </ActionButton>
    </div>
  </FormDialog>
</template>
