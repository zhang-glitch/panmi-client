<script setup lang="ts">
import ActionLink from '@/components/ActionLink.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import { computed, nextTick, ref, watch } from 'vue'
import type { Limit } from '@/api/admin/config'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useConfirm } from '@/components/useConfirm'
import LimitRow from './LimitRow.vue'

const state = useSection('limits')
const { value, current, busy, conflict } = state
const guestLow = computed(() => value.value!.overrides.global?.guest < 10)
watch(
  () => value.value?.dynamicKeyFailuresPerIp,
  () => (state.error.value = ''),
)
const ask = useConfirm()
const query = ref('')
const group = ref('')
const customOnly = ref(false)
const editing = ref('')
const toolbar = ref<HTMLElement>()
const page = ref(1)
const pageSize = 10
const total = computed(() => current.value?.data.total)
const failureDefault = computed(() => current.value?.data.defaultDynamicKeyFailuresPerIp)
const failureChanged = computed(() => value.value?.dynamicKeyFailuresPerIp !== failureDefault.value)
const failureInvalid = computed(() => {
  const n = value.value?.dynamicKeyFailuresPerIp
  return n !== undefined && (!Number.isInteger(n) || n < 1 || n > 10000)
})
const routes = computed(() => current.value?.data.routes ?? [])
const groups = computed(() => [...new Set(routes.value.map((r) => r.group!))])
const count = computed(() => routes.value.filter((row) => value.value?.overrides[row.id]).length)
function edit(id: string, item?: Limit) {
  state.error.value = ''
  const overrides = value.value!.overrides
  if (item) overrides[id] = item
  else delete overrides[id]
}
const invalidRow = computed(() => {
  for (const row of [total.value, ...routes.value]) {
    const item = row && value.value?.overrides[row.id]
    if (item && [item.guest, item.user].some((v) => !Number.isInteger(v) || v < 1 || v > 10000))
      return row
  }
})
const invalid = computed(() => {
  if (failureInvalid.value && invalidRow.value !== total.value)
    return '动态密钥输错上限 请填写 1 至 10000 的整数'
  return invalidRow.value && invalidRow.value.name + ' 请填写 1 至 10000 的整数'
})
const matches = computed(() => {
  const term = query.value.trim().toLowerCase()
  return routes.value.filter(
    (r) =>
      (!group.value || r.group === group.value) &&
      // 输入 150 时会经过默认值 15，不能在输入中途把焦点所在行过滤掉。
      (!customOnly.value || editing.value === r.id || value.value?.overrides[r.id]) &&
      (r.name + ' ' + r.id).toLowerCase().includes(term),
  )
})
const pages = computed(() => Math.ceil(matches.value.length / pageSize))
const visible = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([query, group, customOnly], () => (page.value = 1), { flush: 'sync' })
watch(pages, (n) => (page.value = Math.max(1, Math.min(page.value, n))))
async function turn(n: number) {
  page.value = n
  await nextTick()
  // 翻页后把键盘焦点一并移回列表，避免下一次 Tab 跳过新页内容。
  toolbar.value?.focus({ preventScroll: true })
  toolbar.value?.scrollIntoView?.({ block: 'start' })
}
function locate() {
  const row = invalidRow.value
  if (failureInvalid.value || !row || row === total.value) return
  if (!matches.value.includes(row)) clearFilters()
  page.value = Math.floor(matches.value.indexOf(row) / pageSize) + 1
}
function clearFilters() {
  query.value = group.value = ''
  customOnly.value = false
}
async function restore() {
  if (
    (await ask('总额度、动态密钥输错上限和所有接口将恢复默认值。保存后生效。', '全部恢复')) &&
    value.value
  ) {
    value.value.overrides = {}
    state.error.value = ''
    value.value.dynamicKeyFailuresPerIp = failureDefault.value!
    clearFilters()
  }
}
</script>
<template>
  <ConfigPanel title="接口限流" :state :invalid inline-issue @locate="locate">
    <template #actions>
      <button
        v-if="value && (failureChanged || Object.keys(value.overrides).length)"
        :disabled="busy || !!state.conflict.value"
        class="link"
        @click="restore"
      >
        全部恢复默认
      </button>
    </template>
    <template v-if="value && total">
      <LimitRow :row="total" :locked="!!conflict" :item="value.overrides[total.id]" @edit="edit" />
      <p v-if="guestLow" class="warning" role="status">
        <AppIcon name="info" :size="16" />
        游客总额度较低，可能影响页面加载。低于 10 次/分时，扫码登录和身份确认共用每 IP 60
        次/分的独立额度，仍受各接口上限约束。
      </p>
      <p v-if="value.overrides.global?.user < 10" class="warning" role="status">
        <AppIcon name="info" :size="16" />
        普通用户总额度较低，可能影响页面加载和登录状态确认。
      </p>
      <div v-if="failureDefault !== undefined" class="failure-rule">
        <span class="failure-icon"><AppIcon name="lock" :size="21" /></span>
        <div class="failure-text">
          <div class="guided-heading">
            <label for="key-failures">动态密钥输错上限</label>
            <ConfigHelp topic="limits" term="动态密钥输错上限" />
          </div>
          <p id="key-failures-info">每个 IP 单独计数，首次输错 60 秒后清零。</p>
        </div>
        <div class="failure-field">
          <label class="failure-input" :class="{ changed: failureChanged }">
            <input
              id="key-failures"
              :readonly="!!conflict"
              type="number"
              min="1"
              max="10000"
              required
              inputmode="numeric"
              aria-label="动态密钥输错上限"
              :aria-describedby="failureInvalid ? 'key-failures-error' : 'key-failures-info'"
              :aria-invalid="failureInvalid"
              v-model.number="value.dynamicKeyFailuresPerIp"
            />
            <span>次/分</span>
          </label>
          <span v-if="failureInvalid" id="key-failures-error" class="input-problem">
            限 1–10000 的整数
          </span>
        </div>
        <ActionLink
          v-if="failureChanged"
          :disabled="!!conflict"
          aria-label="恢复默认 · 动态密钥输错上限"
          @click="value.dynamicKeyFailuresPerIp = failureDefault"
        >
          恢复默认
        </ActionLink>
      </div>
      <div
        ref="toolbar"
        class="toolbar"
        tabindex="-1"
        role="group"
        :aria-label="'接口规则第 ' + page + ' 页'"
      >
        <div class="guided-heading">
          <h3>
            接口规则
            <span aria-live="polite">{{ matches.length }} 项</span>
          </h3>
          <ConfigHelp topic="limits" term="总额度与接口规则" />
        </div>
        <div class="finder">
          <AppIcon name="search" :size="17" />
          <input type="search" aria-label="搜索接口" placeholder="搜索接口名称或路径" v-model="query" />
        </div>
        <button class="only" :aria-pressed="customOnly" @click="customOnly = !customOnly">
          <span><AppIcon v-if="customOnly" name="check" :size="13" /></span>
          仅看自定义 ({{ count }})
        </button>
      </div>
      <div class="groups" aria-label="接口分类">
        <button
          v-for="name in ['', ...groups]"
          :key="name"
          class="chip"
          :aria-pressed="group === name"
          @click="group = name"
        >
          {{ name || '全部' }}
        </button>
      </div>
      <div class="rules-list">
        <div class="head" v-if="visible.length">
          <span>接口名称与路径</span>
          <span>游客 IP</span>
          <span>普通用户 ID</span>
          <span>操作</span>
        </div>
        <LimitRow
          v-for="row in visible"
          :key="row.id"
          :data-rule="row.id"
          @focusin="editing = row.id"
          @focusout="editing = ''"
          :row
          :locked="!!conflict"
          :total="value.overrides[total.id] ?? total"
          :recovery="guestLow && row.loginRecovery"
          :item="value.overrides[row.id]"
          @edit="edit"
        />
        <div class="empty" v-if="!visible.length">
          <AppIcon name="search" :size="26" />
          <p>{{ customOnly && !count ? '所有接口均使用默认频率' : '没有符合条件的接口' }}</p>
          <button class="link" @click="clearFilters">清除筛选</button>
        </div>
      </div>
      <nav class="admin-row pages" v-if="pages > 1" aria-label="接口规则分页">
        <button class="quiet" :disabled="page === 1" @click="turn(page - 1)">上一页</button>
        <span role="status">{{ page }} / {{ pages }} 页</span>
        <button class="quiet" :disabled="page === pages" @click="turn(page + 1)">下一页</button>
      </nav>
      <p class="hint">
        同一接口下的不同资源共用额度。管理接口的额度仅用于限制游客和普通用户的访问尝试，不授予管理权限。
      </p>
    </template>
  </ConfigPanel>
</template>
<style scoped>
.failure-rule {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 142px 88px;
  align-items: center;
  padding: 10px 12px;
  gap: 14px;
  border: var(--edge);
  border-radius: 14px;
}
.failure-icon {
  display: grid;
  place-items: center;
  height: 44px;
  background: var(--tint);
  color: var(--accent);
  border-radius: 13px;
}
.failure-text label {
  font-size: 15px;
  font-weight: 600;
}
.failure-text p,
.failure-input span {
  font-size: 12px;
  color: var(--muted);
}
.failure-text p {
  margin: 5px 0 0;
  line-height: 1.6;
}
.failure-field {
  min-width: 0;
}
.failure-rule:has(.input-problem) > button {
  align-self: start;
  min-height: 40px;
}
.failure-input {
  display: flex;
  align-items: center;
  position: relative;
}
.failure-input input {
  width: 100%;
  min-width: 0;
  height: var(--control-height);
  appearance: textfield;
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--field-border);
  border-radius: var(--control-radius);
  padding: 0 48px 0 12px;
}
.failure-input input::-webkit-inner-spin-button {
  appearance: none;
}
.failure-input span {
  position: absolute;
  right: 11px;
  pointer-events: none;
}
.failure-input.changed input,
.failure-input input:focus {
  border-color: var(--accent);
  color: var(--accent);
}
.failure-input input:focus {
  outline: 0;
  box-shadow: 0 0 0 3px var(--tint);
}
.failure-input input[aria-invalid='true'] {
  border-color: var(--error);
}
.failure-rule > button {
  --row-padding: 5px;
  justify-self: center;
}
@media (min-width: 721px) and (max-width: 900px) {
  .failure-rule {
    grid-template-columns: 44px minmax(0, 1fr) 121px 76px;
    gap: 12px;
  }
}
@media (max-width: 720px) {
  .failure-rule {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
    padding: 12px;
  }
  .failure-icon {
    display: none;
  }
  .failure-text {
    grid-column: 1 / -1;
  }
}
.toolbar,
.finder,
.groups,
.only,
.toolbar h3 {
  display: flex;
  align-items: center;
}
.toolbar[tabindex] {
  scroll-margin-top: 18px;
}
.toolbar {
  flex-wrap: wrap;
  gap: var(--action-gap);
  margin: 6px 0 0;
}
.warning {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
  line-height: 1.6;
  color: light-dark(#88480c, #ffd498);
}
.warning svg {
  flex: none;
}
.pages {
  font-size: 13px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  margin-bottom: 6px;
}
.pages button:disabled {
  opacity: 0.5;
}
.toolbar h3 {
  font-size: 17px;
  gap: 6px;
}
.toolbar h3 span {
  font-size: 13px;
  color: var(--muted);
  font-weight: 400;
}
.finder {
  gap: 8px;
  color: var(--muted);
  border: 1px solid var(--field-border);
  border-radius: var(--control-radius);
  padding: 0 12px;
  width: min(300px, 40%);
}
.finder:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--tint);
}
.finder input {
  border: none;
  background: none;
  outline: none;
  font: inherit;
  color: var(--ink);
  height: calc(var(--control-height) - 2px);
  min-width: 0;
  flex: 1;
}
.finder input::placeholder {
  color: var(--muted);
}
.toolbar button.only {
  gap: 7px;
  font-size: 13px;
  color: var(--secondary);
}
.only span {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 5px;
  border: 1px solid var(--muted);
}
.only[aria-pressed='true'] span {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--surface);
}
.groups {
  gap: var(--action-compact-gap);
  flex-wrap: wrap;
  margin-bottom: 0;
}
.groups button.chip {
  color: var(--secondary);
  background: none;
  border: none;
  min-height: var(--action-height);
  font-size: var(--action-font-size);
  border-radius: 9px;
  padding: 0 13px;
}
@media (hover: hover) and (pointer: fine) {
  .groups button:hover {
    background: var(--bg);
  }
}
.groups button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--tint);
  font-weight: 600;
}
.head {
  position: sticky;
  z-index: 1;
  top: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 142px 142px 88px;
  gap: 14px;
  font-size: 13px;
  color: var(--secondary);
  padding: 8px 12px;
  background: var(--weak);
  font-weight: 600;
  border-radius: 9px;
}
.head span:not(:first-child) {
  text-align: center;
}
.empty {
  padding: 45px 0;
  display: grid;
  justify-items: center;
  gap: 10px;
  color: var(--muted);
  border-top: var(--edge);
}
@media (max-width: 900px) {
  .head {
    grid-template-columns: minmax(0, 1fr) 121px 121px 76px;
    gap: 12px;
  }
  .groups button.chip {
    font-size: var(--action-font-compact);
    padding: 0 9px;
  }
}
@media (max-width: 720px) {
  .head {
    display: none;
  }
  .toolbar {
    margin: 5px 0 0;
    gap: var(--action-gap);
  }
  .finder {
    order: 3;
    width: 100%;
  }
  .finder input {
    font-size: 16px;
  }
  .groups {
    display: grid;
    grid-template-columns: 0.65fr repeat(3, minmax(0, 1fr));
    gap: 2px;
    margin: 0;
  }
  .groups button.chip {
    padding: 0;
    font-size: clamp(12px, 3.5vw, 14px);
    justify-content: center;
  }
  .groups button.chip:nth-child(5) {
    grid-column: 2;
  }
  .rules-list {
    border-top: var(--edge);
  }
}
</style>
