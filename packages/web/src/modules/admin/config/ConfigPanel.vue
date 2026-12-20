<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { ref, watch, nextTick, computed, onMounted, onScopeDispose } from 'vue'
import { pick } from './fields'
import type { Section } from '@/api/admin/config'
import type { useSection } from './useDrafts'
const props = defineProps<{ state: ReturnType<typeof useSection<Section>>; invalid?: string }>()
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
  revision,
  conflict,
  keep,
  value,
} = props.state
const form = ref<HTMLFieldSetElement>()
const bar = ref<HTMLElement>()
const floating = computed(
  () => !!(dirty.value || busy.value || conflict.value || error.value || props.invalid),
)
watch(
  floating,
  (active) => {
    if (active && document.activeElement && form.value?.contains(document.activeElement)) onFocus()
  },
  { flush: 'post' },
)
async function returnToEntry() {
  await nextTick()
  const input = form.value?.querySelector<HTMLElement>('.pending-entry input')
  input?.focus()
  input?.scrollIntoView?.({ block: 'center' })
}
// 固定保存栏和软键盘不会减少布局视口的高度，键盘聚焦时核对实际可见范围。
function revealField() {
  const field = document.activeElement
  if (
    !bar.value ||
    !(field instanceof HTMLElement) ||
    !form.value?.contains(field) ||
    field.closest('dialog')
  )
    return
  const viewport = window.visualViewport
  const bottom = Math.min(
    floating.value
      ? bar.value.getBoundingClientRect().top
      : document.querySelector('#bottom')?.getBoundingClientRect().top || window.innerHeight,
    viewport ? viewport.height + viewport.offsetTop : window.innerHeight,
  )
  const rect = field.getBoundingClientRect()
  if (rect.bottom > bottom - 20 && rect.height) window.scrollBy(0, rect.bottom - bottom + 84)
}
function onFocus() {
  window.requestAnimationFrame?.(revealField)
}
onMounted(() => window.visualViewport?.addEventListener('resize', onFocus))
onScopeDispose(() => window.visualViewport?.removeEventListener('resize', onFocus))
const latest = computed(() => conflict.value && pick(page, conflict.value.data))
function submit() {
  if (pending.value) return
  for (const item of form.value!.elements) {
    if (
      (item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement) &&
      !item.closest('form,dialog') &&
      !item.checkValidity()
    ) {
      item.focus()
      item.scrollIntoView?.({ block: 'center' })
      return
    }
  }
  save()
}
</script>
<template>
  <template v-if="current">
    <div ref="bar" :class="floating ? 'admin-save' : 'config-status'">
      <div class="grow">
        <details v-if="conflict" open>
          <summary>版本冲突，请对照后再保存</summary>
          <strong>最新配置</strong>
          <pre>{{ latest }}</pre>
          <strong>本页输入</strong>
          <pre>{{ value }}</pre>
          <button @click="reset">载入最新</button>
          <button @click="keep">保留本页输入</button>
        </details>
        <span
          v-else
          class="save-state"
          :class="{ applied: current.applied && !dirty && !busy }"
          role="status"
        >
          <BrandLoading compact v-if="busy">处理中…</BrandLoading>
          <button v-else-if="pending" type="button" class="link" @click="returnToEntry">
            {{ pending }} · 去添加
          </button>
          <template v-else>
            {{
              dirty
                ? '有未保存修改'
                : (otherDrafts.length ? '本栏' : '') + (current.applied ? '已生效' : '已保存')
            }}
          </template>
        </span>
        <RouterLink v-if="otherDrafts.length" class="other-drafts" :to="'/admin/' + otherDrafts[0]">
          另有 {{ otherDrafts.length }} 处草稿 →
        </RouterLink>
        <small v-else-if="current.data.version">v{{ current.data.version }}</small>
        <button
          v-if="!dirty && current.data.key === 'search_config' && !current.applied"
          class="link"
          @click="refresh"
          :disabled="busy"
        >
          重新确认
        </button>
        <p v-if="error || invalid" role="alert">{{ error || invalid }}</p>
      </div>
      <button v-if="dirty" :disabled="busy" @click="reset">撤销修改</button>
      <button
        v-if="dirty && !pending"
        class="primary"
        :disabled="!dirty || busy || !!invalid || !!conflict"
        @click="submit"
      >
        保存并生效
      </button>
    </div>
    <fieldset :key="revision" ref="form" :disabled="busy" @focusin="onFocus"><slot /></fieldset>
  </template>
  <div v-else-if="error" role="alert">
    {{ error }}
    <button @click="refresh">重试</button>
  </div>
  <p v-else><BrandLoading>正在加载配置…</BrandLoading></p>
</template>
