<script setup lang="ts">
import { computed, ref } from 'vue'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import { useCopy } from '@/components/useCopy'
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import CatalogDialog from './components/CatalogDialog.vue'
import SourceGroup from './components/SourceGroup.vue'
import { useSources, groups } from './composables/useSources'
const state = useSection('sources')
const { value, changed } = state
const catalog = useSources(value)
const { preview, checking, busy, blocked, check, error, dialog, sync, count, reason } = catalog
const { copied: copiedVersion, manual: manualVersion, copy: copyVersion } = useCopy()
type SourceGroupName = keyof typeof groups
const active = ref<SourceGroupName>('channels')
const options = computed(() =>
  (Object.keys(groups) as SourceGroupName[]).map((name) => ({
    value: name,
    label: groups[name],
    count: value.value?.[name].length,
    dirty: changed((v) => v[name]) || (name === 'channels' && !!state.pending.value),
  })),
)
function reveal(field: HTMLElement) {
  const name = field.closest<HTMLElement>('[data-panel]')?.dataset.panel
  if (name && Object.hasOwn(groups, name)) active.value = name as SourceGroupName
}
function closeCatalog() {
  dialog.value = false
  reason.value = ''
}
</script>
<template>
  <ConfigPanel title="搜索来源" :state @reveal="reveal">
    <template #intro>
      <div class="catalog-info">
        <small>
          上游目录 ·
          <button
            v-if="preview?.currentVersion"
            class="link"
            aria-label="复制版本号"
            :title="preview.currentVersion"
            @click="copyVersion(preview.currentVersion)"
          >
            {{ preview.currentVersion.slice(0, 8) }}
            <AppIcon :name="copiedVersion === preview.currentVersion ? 'check' : 'copy'" :size="16" />
            <span class="version-label">复制版本号</span>
          </button>
          <span v-else>待同步</span>
          <ActionButton class="link" :busy="checking" :disabled="busy || blocked" @click="check(true)">
            检查更新
          </ActionButton>
          <span v-if="blocked" class="blocked-note">更新前请先保存或撤销来源与搜索行为修改</span>
        </small>
        <p
          v-if="manualVersion && manualVersion === preview?.currentVersion"
          role="status"
          style="overflow-wrap: anywhere"
        >
          请手动复制版本号 {{ manualVersion }}
        </p>
        <p v-if="error" role="alert">{{ error }}</p>
        <BrandLoading v-if="busy && !preview && !checking" compact />
      </div>
      <CatalogDialog
        v-if="dialog && preview"
        :preview
        :busy="state.busy.value"
        :error="state.error.value"
        v-model="reason"
        @close="closeCatalog"
        @action="sync"
      />
    </template>
    <template #default>
      <div class="admin-row source-header" v-if="value && preview">
        <SourceSegments v-model="active" :options aria-label="来源类型" />
        <small>
          {{ count(active) }} / {{ value[active].length }}
          {{ active === 'panTypes' ? '已启用' : '参与搜索' }}
        </small>
      </div>
      <template v-if="value && preview">
        <div
          v-for="group in options"
          :key="group.value"
          :data-panel="group.value"
          v-show="active === group.value"
        >
          <SourceGroup :group="group.value" :value :catalog />
        </div>
      </template>
      <p v-else-if="error">请先检查上游目录更新</p>
    </template>
  </ConfigPanel>
</template>
<style scoped>
.source-header small {
  color: var(--muted);
  font-size: 13px;
}
.source-header {
  gap: 8px;
  margin-bottom: 4px;
}
.catalog-info {
  margin: -6px 0 12px;
  font-size: 14px;
}
.catalog-info small {
  font-size: 13px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 10px;
}
.catalog-info .link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
}
@media (max-width: 420px) {
  .version-label {
    display: none;
  }
}
.blocked-note {
  display: block;
  margin-top: 4px;
}
</style>
