<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import AppInput from '@/components/AppInput.vue'
import AppSelect from '@/components/AppSelect.vue'
import { ref, computed, watch } from 'vue'
import type { Board } from '@/api/admin/config'
import { previewBoard } from '@/api/admin/github'
import type { Ranking } from '@/api/github'
import { useAction } from '@/modules/admin/useAction'
import FormDialog from '@/modules/admin/FormDialog.vue'
import RankingPoster from '@/modules/github/RankingPoster.vue'
import { templates, type Template } from '@/modules/github/ranking'
import { suggestions, validate } from '../boards'
const props = defineProps<{ board: Board; others: Board[] }>()
const emit = defineEmits<{ close: []; apply: [item: Board] }>()
const draft = ref({ ...props.board })
const { run, busy, error } = useAction()
const result = ref<Ranking>()
const invalid = computed(() => validate(draft.value, props.others))
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(props.board))
// 变更查询须重试查。名称与默认模板只影响画布，不读取或写入门户个人偏好。
watch(
  () => draft.value.url,
  () => {
    result.value = undefined
    error.value = ''
  },
)
const sheet = computed(
  () =>
    result.value && {
      ...result.value,
      name: draft.value.name,
      template: draft.value.template as Template,
    },
)
function preview() {
  run(async (signal) => {
    result.value = await previewBoard(draft.value, signal)
  })
}
</script>
<template>
  <FormDialog title="编辑榜单" :dirty :busy @close="emit('close')">
    <fieldset :disabled="busy">
      <template v-if="draft.source !== 'trending'">
        <details>
          <summary>从预设填写</summary>
          <button
            v-for="preset in suggestions"
            :key="preset.name"
            class="chip"
            @click="Object.assign(draft, preset)"
          >
            {{ preset.name }}
          </button>
        </details>
        <GuidedField topic="rankings" label="GitHub 仓库搜索链接" term="搜索与趋势" v-slot="{ id }">
          <AppInput :id type="url" v-model.trim="draft.url" maxlength="1024" />
        </GuidedField>
        <small>搜索条件将公开，请勿输入令牌或其他敏感信息。</small>
      </template>
      <label>
        榜单名称
        <AppInput maxlength="20" v-model.trim="draft.name" />
      </label>
      <GuidedField topic="rankings" label="默认模板" term="显示与模板" v-slot="{ id }">
        <AppSelect :id v-model="draft.template" aria-label="默认模板" :options="templates" />
      </GuidedField>
      <p v-if="invalid || error" role="alert">{{ invalid || error }}</p>
      <div class="admin-row">
        <button class="quiet" :disabled="!!invalid" @click="preview">试查预览</button>
        <button class="primary" :disabled="!!invalid" @click="emit('apply', draft)">应用到草稿</button>
      </div>
    </fieldset>
    <RankingPoster
      v-if="busy || (sheet && !sheet.partial && sheet.items.length)"
      :data="busy ? undefined : sheet"
    />
    <template v-else-if="sheet">
      <p v-if="sheet.partial">上游结果不完整</p>
      <p v-else-if="!sheet.items.length">暂无匹配仓库</p>
    </template>
  </FormDialog>
</template>
