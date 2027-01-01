<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import SourceSegments from '@/modules/admin/SourceSegments.vue'
import { useCopy } from '@/components/useCopy'
import ActionButton from '@/components/ActionButton.vue'
import CopyIcon from '@/components/CopyIcon.vue'
import BackToTop from '@/components/BackToTop.vue'
import RetryNote from '@/components/RetryNote.vue'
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
// 目录与运行数据并行读取，失败时共用一次反馈和重试，不重复触发已成功的请求。
const readIssue = computed(() => {
  if (error.value && health.error) return '上游目录和运行数据未更新，当前展示已保存的来源'
  if (error.value) return preview.value ? error.value : '上游目录不可用，当前展示已保存的来源'
  return health.error && health.error + ' · 数据未更新'
})
function retryReads() {
  if (error.value) void check(false)
  if (health.error) void health.refresh()
}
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
          <details v-if="preview?.currentVersion" class="catalog-version">
            <summary>目录版本</summary>
            <button
              class="link"
              aria-label="复制版本号"
              :title="
                copiedVersion === preview.currentVersion
                  ? '已复制'
                  : '复制版本号 ' + preview.currentVersion
              "
              @click="copyVersion(preview.currentVersion)"
            >
              {{ preview.currentVersion.slice(0, 8) }}
              <CopyIcon :copied="copiedVersion === preview.currentVersion" :size="16" />
            </button>
            <span class="visually-hidden" role="status">
              {{ copiedVersion === preview.currentVersion ? '版本号已复制' : '' }}
            </span>
          </details>
          <span v-else-if="preview">待同步</span>
          <ActionButton
            class="link"
            :busy="checking"
            :disabled="busy || blocked"
            :title="blocked ? '请先保存或撤销修改' : undefined"
            @click="check(true)"
          >
            检查更新
          </ActionButton>
        </small>
      </div>
    </template>
    <template #intro>
      <div v-if="manualVersion || readIssue" class="catalog-notice">
        <p
          v-if="manualVersion && manualVersion === preview?.currentVersion"
          role="status"
          style="overflow-wrap: anywhere"
        >
          请手动复制版本号 {{ manualVersion }}
        </p>
        <RetryNote
          v-if="readIssue"
          :message="readIssue"
          :disabled="busy || health.busy"
          @retry="retryReads"
        />
      </div>
      <CatalogDialog
        v-if="dialog && preview"
        :preview
        :busy="state.busy.value"
        v-model="reason"
        @close="closeCatalog"
        @action="sync"
      />
    </template>
    <template #default>
      <div v-if="value && busy && !preview && !checking" class="catalog-loading">
        <BrandLoading fill>正在加载上游目录…</BrandLoading>
      </div>
      <template v-else-if="value && (preview || error)">
        <div class="admin-row source-header">
          <SourceSegments v-model="active" :options aria-label="来源类型" />
          <small v-if="active === 'panTypes'">
            {{ count(active) }} / {{ value[active].length }}
            已启用
          </small>
          <div v-else class="period period-picker" role="group" aria-label="统计时间范围">
            <button
              v-for="n in [1, 7, 30]"
              :key="n"
              :aria-pressed="health.period === n"
              :disabled="health.busy && health.period === n"
              :title="health.period === n ? '重新加载当前时段' : undefined"
              @click="health.period === n ? health.refresh() : (health.period = n)"
            >
              {{ n === 1 ? '今天' : '近 ' + n + ' 天' }}
            </button>
          </div>
        </div>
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
  gap: var(--action-tight-gap);
  min-height: var(--action-height);
}
@media (max-width: 580px) {
  .period {
    width: 100%;
  }
  .period button {
    flex: 1;
  }
}
.catalog-version {
  position: relative;
}
.catalog-version summary {
  list-style: none;
  cursor: pointer;
  min-height: var(--action-height);
  display: flex;
  align-items: center;
  color: var(--secondary);
  font-size: 13px;
}
.catalog-version summary::after {
  content: '';
  width: 6px;
  height: 6px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
  margin: -4px 5px 0 7px;
}
.catalog-version[open] button.link {
  position: absolute;
  top: 100%;
  z-index: 6;
  right: 0;
  border: var(--edge);
  background: var(--surface);
  padding: 6px 12px;
  border-radius: 10px;
  box-shadow: var(--soft);
}
@media (max-width: 720px) {
  /* 版本号展开时为复制入口留位，不盖住下方频道和插件。 */
  .catalog-version[open] button.link {
    position: static;
    min-height: 44px;
    padding: 0 6px;
    box-shadow: none;
  }
  .catalog-version[open] summary::after {
    transform: rotate(225deg);
    margin-top: 4px;
  }
}
</style>
