<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { ref } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
import AppIcon from '@/components/AppIcon.vue'
import CatalogDialog from './components/CatalogDialog.vue'
import PluginOptions from './components/PluginOptions.vue'
import { useSources, groups, idOf, nameOf } from './composables/useSources'
const state = useSection('sources')
const { value } = state
const adding = ref(false)
const copiedVersion = ref('')
const manualVersion = ref('')
async function copyVersion(version: string) {
  manualVersion.value = ''
  try {
    await navigator.clipboard.writeText(version)
    copiedVersion.value = version
  } catch {
    copiedVersion.value = ''
    manualVersion.value = version
  }
}
const {
  group,
  query,
  filter,
  channel,
  duplicate,
  preview,
  busy,
  error,
  dialog,
  reason,
  blocked,
  rows,
  drives,
  filtered,
  check,
  sync,
  count,
  unavailable,
  add,
  remove,
  custom,
  batch,
  targetsFor,
} = useSources(value)
const icons = { channels: 'layers', plugins: 'admin', panTypes: 'tools' }
function addChannel() {
  add()
  adding.value = false
}
</script>
<template>
  <ConfigPanel :state>
    <template v-if="value">
      <div class="admin-row">
        <h2>搜索来源</h2>
        <button
          v-if="group === 'channels'"
          class="quiet"
          :disabled="!preview?.currentVersion"
          @click="adding = !adding"
        >
          ＋ 新增频道
        </button>
      </div>
      <small>
        上游目录 ·
        <button
          v-if="preview?.currentVersion"
          class="link"
          :title="preview.currentVersion"
          @click="copyVersion(preview.currentVersion)"
        >
          {{ preview.currentVersion.slice(0, 8) }} ·
          {{ copiedVersion === preview.currentVersion ? '已复制' : '复制版本号' }}
        </button>
        <span v-else>待同步</span>
        　
        <button class="link" :disabled="busy || blocked" @click="check(true)">检查更新</button>
        <span v-if="blocked">请先保存或撤销来源与搜索行为修改</span>
      </small>
      <p
        v-if="manualVersion && manualVersion === preview?.currentVersion"
        role="status"
        style="overflow-wrap: anywhere"
      >
        请手动复制版本号 {{ manualVersion }}
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="preview">
        <form v-if="adding && group === 'channels'" class="admin-row" @submit.prevent="addChannel">
          <AppInput
            required
            pattern="[A-Za-z0-9_]{1,64}"
            maxlength="64"
            placeholder="频道标识，不带 @"
            aria-label="频道标识"
            v-model.trim="channel"
          />
          <button class="quiet" :disabled="!channel || duplicate">添加到草稿</button>
          <span v-if="duplicate">标识已存在</span>
        </form>
        <div class="source-groups">
          <button
            v-for="(label, key) in groups"
            :key="key"
            :aria-pressed="group === key"
            @click="group = key"
          >
            <AppIcon :name="icons[key]" />
            <span>
              {{ label }}
              <small>
                <span>{{ count(key) }} / {{ value[key].length }}</span>
                {{ key === 'panTypes' ? '已启用' : '参与搜索' }}
              </small>
            </span>
          </button>
        </div>
        <div class="admin-row">
          <AppInput
            class="filter"
            type="search"
            v-model.trim="query"
            :placeholder="'搜索' + groups[group]"
          />
          <div>
            <button
              v-for="name in ['全部', '参与搜索', '已停用', '不可用']"
              :key="name"
              class="chip"
              :aria-pressed="filter === name"
              @click="filter = name"
            >
              {{ name }}
            </button>
          </div>
        </div>
        <div class="admin-row">
          <small>匹配 {{ rows.length }} 项</small>
          <div class="admin-row bulk">
            <button
              v-for="enabled in [true, false]"
              :key="String(enabled)"
              :class="{ danger: !enabled }"
              :disabled="!targetsFor(enabled).length"
              @click="batch(enabled)"
            >
              {{ enabled ? '批量启用' : '批量停用' }}
              <span>{{ targetsFor(enabled).length }}</span>
            </button>
          </div>
        </div>
        <OrderedList
          v-if="group === 'panTypes'"
          :items="drives"
          :disabled="filtered"
          :identify="idOf"
          @change="value.panTypes = $event"
        >
          <template #default="{ row }">
            <span class="grow">{{ row.label }}</span>
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="row.label" />
              {{ row.enabled ? '已启用' : '已停用' }}
            </label>
          </template>
        </OrderedList>
        <div v-else class="source-rows">
          <div class="admin-row admin-entry" v-for="row in rows" :key="idOf(row)">
            <div class="grow">
              <strong>{{ nameOf(row) }}</strong>
              <small v-if="nameOf(row) !== idOf(row)">{{ idOf(row) }}</small>
            </div>
            <button class="danger" v-if="group === 'channels' && custom(row)" @click="remove(row)">
              删除
            </button>
            <PluginOptions
              v-if="group === 'plugins' && 'id' in row && ['aipan', 'cyg'].includes(row.id)"
              :plugin="row"
            />
            <label class="switch">
              <AppSwitch
                :aria-label="idOf(row)"
                :disabled="unavailable(row) && !row.enabled"
                v-model="row.enabled"
              />
              {{
                unavailable(row)
                  ? row.enabled
                    ? '已跳过'
                    : '不可用'
                  : row.enabled
                    ? '已启用'
                    : '已停用'
              }}
            </label>
          </div>
        </div>
        <CatalogDialog
          v-if="dialog"
          :preview
          :busy="state.busy.value"
          :error="state.error.value"
          v-model="reason"
          @close="dialog = false"
          @action="sync"
        />
      </template>
    </template>
  </ConfigPanel>
</template>

<style scoped>
.bulk {
  gap: 12px;
}
.bulk button {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--tint);
  color: var(--accent);
  min-height: 40px;
}
.bulk span {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.bulk button:disabled {
  background: var(--weak);
  color: var(--muted);
}
button.danger:not(:disabled) {
  color: var(--error);
  background: color-mix(in srgb, var(--error) 8%, var(--surface));
}
</style>
