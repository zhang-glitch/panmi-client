<script setup lang="ts">
import StatusDot from '@/components/StatusDot.vue'
import { ElCollapse, ElCollapseItem } from 'element-plus'
import { useConfirm } from '@/components/useConfirm'
import AppIcon from '@/components/AppIcon.vue'
import { useFormError } from '../useFormError'
import ConfigHelp from '../ConfigHelp.vue'
import { useSessionStore } from '@/stores/session'
import { read, write } from '@/utils/storage'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import BrandLoading from '@/components/BrandLoading.vue'
import { ref, watch, nextTick, computed, onMounted, onScopeDispose } from 'vue'
import ConflictDialog from './ConflictDialog.vue'
import type { Section } from '@/api/admin/config'
import type { useSection } from './useDrafts'
type Group = {
  name: string
  title: string
  icon: string
  meta?: string
  dirty?: boolean
  independent?: boolean
}
const props = defineProps<{
  state: Omit<ReturnType<typeof useSection<Section>>, 'changed'>
  title: string
  groups?: Group[]
  invalid?: string
  inlineIssue?: boolean
}>()
const {
  page,
  pending,
  otherDrafts,
  busy,
  current,
  error,
  save,
  refresh,
  dirty,
  reset,
  restore,
  onlyEntry,
  revision,
  conflict,
  merged,
  resolveConflict,
} = props.state
const emit = defineEmits<{ reveal: [field: HTMLElement]; locate: [] }>()
const form = ref<HTMLElement>()
// 首次加载失败保留重试入口，已有配置的保存和同步失败只弹一次消息。
useFormError(() => current.value && error.value, form)
watch(
  () => props.invalid,
  (invalid) => {
    if (invalid) error.value = ''
  },
)
const key = 'panmi-admin-panels:' + useSessionStore().user?.id + ':' + page
const names = computed(() => props.groups?.map((g) => g.name) ?? [])
function initial(): string[] {
  try {
    const saved: unknown = JSON.parse(read(key) || 'null')
    if (Array.isArray(saved)) return names.value.filter((name) => saved.includes(name))
  } catch {
    /* 忽略失效的本地偏好 */
  }
  return names.value.slice(0, 1)
}
const expanded = ref(initial())
watch(expanded, (keys) => write(key, JSON.stringify(keys)))
const allOpen = computed(() => names.value.every((name) => expanded.value.includes(name)))
const bar = ref<HTMLElement>()
const floating = computed(() => dirty.value || !!conflict.value)
const recheckRequired = computed(
  () => current.value?.data.key === 'search_config' && !current.value.applied,
)
async function reveal(field?: HTMLElement | null) {
  if (!field) return
  const group = field.closest<HTMLElement>('[data-panel]')?.dataset.panel
  if (group && !expanded.value.includes(group)) expanded.value = [...expanded.value, group]
  emit('reveal', field)
  const details = field.closest('details')
  if (details) details.open = true
  await nextTick()
  field.focus({ preventScroll: true })
  field.scrollIntoView?.({ block: 'center' })
}
function returnToEntry() {
  return reveal(form.value?.querySelector<HTMLElement>('.pending-entry input'))
}
async function locate() {
  emit('locate')
  await nextTick()
  return reveal(form.value?.querySelector<HTMLElement>('[aria-invalid="true"]:not(dialog *, form *)'))
}
// 新增分类等场景没有悬浮保存栏，仍需避开移动端导航和软键盘。
function revealField() {
  const field = document.activeElement
  if (
    !(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) ||
    field.readOnly ||
    field.type === 'checkbox' ||
    field.type === 'radio' ||
    !form.value?.contains(field) ||
    field.closest('dialog')
  )
    return
  const viewport = window.visualViewport
  const overlay = (floating.value && bar.value) || document.getElementById('bottom')
  const bottom = Math.min(
    overlay?.getBoundingClientRect().top || window.innerHeight,
    viewport ? viewport.height + viewport.offsetTop : window.innerHeight,
  )
  const rect = field.getBoundingClientRect()
  if (rect.bottom > bottom - 20 && rect.height) window.scrollBy(0, rect.bottom - bottom + 84)
}
function onFocus() {
  window.requestAnimationFrame?.(revealField)
}
// 首次输入时焦点已经在字段上。保存栏挂载或提示换行增高时再核对遮挡，不逐键测量。
watch(
  [floating, bar],
  ([shown, element], _, cleanup) => {
    if (!shown || !element) return
    const observer = new ResizeObserver(revealField)
    observer.observe(element, { box: 'border-box' })
    cleanup(() => observer.disconnect())
  },
  { flush: 'post' },
)
onMounted(() => window.visualViewport?.addEventListener('resize', onFocus))
onScopeDispose(() => window.visualViewport?.removeEventListener('resize', onFocus))
const comparing = ref(false)
watch(conflict, (next) => (comparing.value = !!next), { immediate: true })
const reopen = ref<HTMLButtonElement>()
const heading = ref<HTMLElement>()
watch(
  comparing,
  (open) => {
    if (!open)
      (reopen.value ?? bar.value?.querySelector<HTMLElement>('.primary') ?? heading.value)!.focus({
        preventScroll: true,
      })
  },
  { flush: 'post' },
)
const refreshing = ref(false)
async function recheck() {
  refreshing.value = true
  try {
    await refresh()
  } finally {
    refreshing.value = false
  }
}
const feedback = ref('')
// 只有本次保存请求失败才允许原地重试，同步、初次加载失败沿用各自的提示。
const failed = ref(false)
watch([error, dirty], () => {
  if (!error.value || !dirty.value) failed.value = false
})
const ask = useConfirm()
async function discard() {
  if (!(await ask('将清除本栏全部未保存的修改，其他栏目的草稿不受影响。', '放弃修改', '继续编辑')))
    return
  reset()
  await nextTick()
  form.value?.querySelector<HTMLButtonElement>('.restore-draft')?.focus()
}
async function submit() {
  // 切页或输入待添加项时，旧保存按钮的迟到事件不能读取已卸载表单或提交不完整配置。
  if (!form.value || pending.value || props.invalid) return
  for (const item of form.value.querySelectorAll('.config-fields input, .config-fields textarea')) {
    if (
      (item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement) &&
      !item.closest('form,dialog') &&
      !item.checkValidity()
    ) {
      await reveal(item)
      return
    }
  }
  await save()
  failed.value = !!error.value
  if (!error.value && !dirty.value && !conflict.value)
    feedback.value = current.value?.applied ? '配置已生效' : '配置已保存'
}
</script>
<template>
  <section class="config-page">
    <header class="config-head admin-row">
      <div class="guided-heading">
        <h2 ref="heading" tabindex="-1">{{ title }}</h2>
        <ConfigHelp :topic="page" />
      </div>
      <div class="config-actions">
        <slot name="actions" />
        <button
          v-if="current && names.length > 1"
          class="panel-toggle"
          @click="expanded = allOpen ? [] : names"
        >
          <AppIcon name="down" :size="15" :class="{ flipped: allOpen }" />
          {{ allOpen ? '全部收起' : '全部展开' }}
        </button>
      </div>
    </header>
    <template v-if="current">
      <SuccessFeedback v-model="feedback" />
      <ConflictDialog
        v-if="conflict && comparing"
        :rows="conflict.rows"
        :selected="conflict.choices"
        @close="comparing = false"
        @resolve="resolveConflict"
      />
      <div
        v-if="(floating && !onlyEntry) || otherDrafts.length || recheckRequired || invalid"
        ref="bar"
        :class="floating ? 'admin-save' : 'config-status'"
      >
        <div class="grow">
          <button v-if="conflict" ref="reopen" class="link" @click="comparing = true">
            处理版本冲突（{{ conflict.rows.length }}）
          </button>
          <StatusDot
            v-else
            class="save-state"
            role="status"
            :type="
              busy && dirty
                ? 'processing'
                : failed
                  ? 'error'
                  : dirty || pending
                    ? 'warning'
                    : current.applied
                      ? 'success'
                      : 'default'
            "
          >
            <button v-if="pending" type="button" class="link" @click="returnToEntry">
              {{ pending }} · 去添加
            </button>
            <template v-else-if="busy && dirty">正在保存…</template>
            <span v-else-if="failed" class="failed-save">保存失败，修改已保留</span>
            <template v-else>
              {{
                dirty
                  ? merged
                    ? '修改已合并，请核对后保存'
                    : '有未保存修改'
                  : (otherDrafts.length ? '本栏' : '') + (current.applied ? '已生效' : '已保存')
              }}
            </template>
          </StatusDot>
          <RouterLink v-if="otherDrafts.length" class="other-drafts" :to="'/admin/' + otherDrafts[0]">
            另有 {{ otherDrafts.length }} 处草稿 →
          </RouterLink>
          <small v-else-if="current.data.version && !dirty">v{{ current.data.version }}</small>
          <ActionButton
            :busy="refreshing"
            v-if="!dirty && recheckRequired"
            class="link"
            @click="recheck"
            :disabled="busy"
          >
            重新确认
          </ActionButton>
          <p v-if="invalid" role="alert" class="save-issue" :class="{ compact: inlineIssue }">
            <span :class="{ 'visually-hidden': inlineIssue }">{{ invalid }}</span>
            <button type="button" class="link" @click="locate">定位问题</button>
          </p>
        </div>
        <button v-if="dirty" class="discard" :disabled="busy" @click="discard">撤销修改</button>
        <ActionButton
          :busy
          v-if="dirty && !pending && !conflict"
          class="primary"
          :disabled="!dirty || busy || !!invalid"
          busy-text="保存中"
          @click="submit"
        >
          {{ failed ? '重新保存' : '保存并生效' }}
        </ActionButton>
      </div>
    </template>
    <div v-else-if="error" role="alert" class="admin-sheet retry-note start">
      <span>{{ error }}</span>
      <button class="quiet" @click="refresh">
        <AppIcon name="retry" :size="16" />
        重试
      </button>
    </div>
    <p v-else class="end"><BrandLoading fill>正在加载配置…</BrandLoading></p>
    <div ref="form" @focusin="onFocus">
      <div class="restore-bar" v-if="restore" role="status">
        已撤销本栏修改
        <button class="link restore-draft" @click="restore()">恢复草稿</button>
      </div>
      <slot name="intro" v-if="current" />
      <ElCollapse v-if="groups" v-model="expanded" class="config-panels">
        <template v-for="group of groups" :key="group.name">
          <ElCollapseItem
            v-if="current || group.independent"
            :name="group.name"
            :data-panel="group.name"
            class="admin-sheet"
          >
            <template #title>
              <span class="group-icon"><AppIcon :name="group.icon" :size="18" /></span>
              <span class="group-title">{{ group.title }}</span>
              <span v-if="group.dirty" class="group-dirty">未保存</span>
              <span v-if="group.meta" class="group-meta">{{ group.meta }}</span>
            </template>
            <slot v-if="group.independent" :name="group.name" />
            <fieldset v-else class="config-fields" :key="revision" :disabled="busy || !!conflict">
              <slot :name="group.name" />
            </fieldset>
          </ElCollapseItem>
        </template>
      </ElCollapse>
      <div v-else-if="current" class="admin-sheet config-body">
        <fieldset
          class="config-fields"
          :key="revision"
          :disabled="busy || (page !== 'limits' && !!conflict)"
        >
          <slot />
        </fieldset>
      </div>
    </div>
  </section>
</template>
<style>
@import './panels.css';
</style>
