<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import { useCopy } from '@/components/useCopy'
import ActionButton from '@/components/ActionButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BackToTop from '@/components/BackToTop.vue'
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
const active = ref<SourceGroupName>(useRoute().query.kind === 'plugin' ? 'plugins' : 'channels')
const { health } = catalog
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
    <template #actions>
      <div v-if="state.current.value" class="catalog-info">
        <small>
          <span class="catalog-label">上游目录</span>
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
        </small>
      </div>
    </template>
    <template #intro>
      <div
        v-if="blocked || manualVersion || error || (busy && !preview && !checking)"
        class="catalog-notice"
      >
        <span v-if="blocked" class="blocked-note">检查目录更新前请先保存或撤销当前修改</span>
        <p
          v-if="manualVersion && manualVersion === preview?.currentVersion"
          role="status"
          style="overflow-wrap: anywhere"
        >
          请手动复制版本号 {{ manualVersion }}
        </p>
        <p v-if="error" role="alert">{{ error }}</p>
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
      <div v-if="value && busy && !preview && !checking" class="catalog-loading">
        <BrandLoading>正在加载上游目录…</BrandLoading>
      </div>
      <template v-else-if="value && (preview || error)">
        <div class="admin-row source-header">
          <SourceSegments v-model="active" :options aria-label="来源类型" />
          <small v-if="active === 'panTypes'">
            {{ count(active) }} / {{ value[active].length }}
            已启用
          </small>
          <div v-else class="period" role="group" aria-label="统计时间范围">
            <button
              v-for="n in [1, 7, 30]"
              :key="n"
              :aria-pressed="health.period === n"
              @click="health.period = n"
            >
              {{ n === 1 ? '今天' : '近 ' + n + ' 天' }}
            </button>
            <ActionButton class="link" :busy="health.busy" @click="health.refresh()">
              <AppIcon name="retry" :size="15" />
              刷新数据
            </ActionButton>
          </div>
        </div>
        <p v-if="!preview" class="hint">上游目录暂不可用，当前展示已保存的来源，暂不能判断下架状态。</p>
        <div
          v-for="group in options"
          :key="group.value"
          :data-panel="group.value"
          v-show="active === group.value"
        >
          <SourceGroup :group="group.value" :value :catalog>
            <BackToTop v-if="active === group.value" />
          </SourceGroup>
        </div>
      </template>
    </template>
  </ConfigPanel>
</template>
<style scoped>
.period {
  display: flex;
  gap: 3px;
  align-items: center;
  font-size: 13px;
}
.period button {
  padding: 0 9px;
  border-radius: 9px;
}
.period button[aria-pressed='true'] {
  background: var(--tint);
  font-weight: 650;
}
.period button[aria-pressed='false'] {
  color: var(--muted);
}
.period .link {
  margin-left: 5px;
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.source-header small {
  color: var(--muted);
  font-size: 13px;
}
.source-header {
  gap: 3px 8px;
}
[data-panel] {
  container-type: inline-size;
  --source-toolbar-height: 54px;
}
.catalog-info {
  font-size: 14px;
}
.catalog-notice {
  font-size: 13px;
  margin-bottom: 10px;
}
.catalog-loading {
  display: grid;
  place-items: center;
  min-height: 220px;
  color: var(--secondary);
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
@media (max-width: 580px) {
  .period {
    width: 100%;
  }
  .period .link {
    margin-left: auto;
  }
  .period button {
    padding: 0 6px;
  }
  .catalog-label,
  .version-label {
    display: none;
  }
}
.blocked-note {
  display: block;
  margin-top: 4px;
}
</style>
