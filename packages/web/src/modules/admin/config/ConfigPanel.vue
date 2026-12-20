<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { ref, computed, onMounted, onScopeDispose } from 'vue'
import { pick } from './fields'
import type { Section } from '@/api/admin/config'
import type { useSection } from './useDrafts'
const props = defineProps<{ state: ReturnType<typeof useSection<Section>>; invalid?: string }>()
const {
  page,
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
    bar.value.getBoundingClientRect().top,
    viewport ? viewport.height + viewport.offsetTop : window.innerHeight,
  )
  const rect = field.getBoundingClientRect()
  if (rect.bottom > bottom - 20 && rect.height) window.scrollBy(0, rect.bottom - bottom + 84)
}
function onFocus() {
  requestAnimationFrame(revealField)
}
onMounted(() => window.visualViewport?.addEventListener('resize', onFocus))
onScopeDispose(() => window.visualViewport?.removeEventListener('resize', onFocus))
const latest = computed(() => conflict.value && pick(page, conflict.value.data))
function submit() {
  for (const item of form.value!.elements)
    if (!(item as HTMLElement).closest('form,dialog') && !(item as HTMLInputElement).reportValidity())
      return
  save()
}
</script>
<template>
  <template v-if="current">
    <fieldset :key="revision" ref="form" :disabled="busy" @focusin="onFocus"><slot /></fieldset>
    <div ref="bar" class="admin-save">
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
      <button class="primary" :disabled="!dirty || busy || !!invalid || !!conflict" @click="submit">
        保存并生效
      </button>
    </div>
  </template>
  <div v-else-if="error" role="alert">
    {{ error }}
    <button @click="refresh">重试</button>
  </div>
  <p v-else><BrandLoading>正在加载配置…</BrandLoading></p>
</template>
