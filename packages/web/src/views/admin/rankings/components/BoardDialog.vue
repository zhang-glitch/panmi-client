<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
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
import { nameProblem, linkProblem, suggestions } from '../boards'
const props = defineProps<{ board: Board; others: Board[]; creating: boolean }>()
const emit = defineEmits<{ close: []; apply: [item: Board] }>()
const draft = ref({ ...props.board })
const { run, busy, error } = useAction()
const result = ref<Ranking>()
const nameTouched = ref(false)
const linkTouched = ref(false)
const nameError = computed(() => nameProblem(draft.value, props.others))
const linkError = computed(() => linkProblem(draft.value, props.others))
const invalid = computed(() => nameError.value || linkError.value)
const showNameError = computed(() => !!nameError.value && (nameTouched.value || !!draft.value.name))
const showLinkError = computed(() => !!linkError.value && (linkTouched.value || !!draft.value.url))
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
  <FormDialog
    :error
    v-slot="{ close }"
    :title="creating ? '新增榜单' : '编辑榜单'"
    :dirty
    :busy
    @close="emit('close')"
  >
    <fieldset :disabled="busy">
      <template v-if="draft.source !== 'trending'">
        <details>
          <summary>从预设填写</summary>
          <div class="tag-choices">
            <button
              v-for="preset in suggestions"
              :key="preset.name"
              class="chip tag-choice"
              @click="Object.assign(draft, preset)"
            >
              <span>{{ preset.name }}</span>
            </button>
          </div>
        </details>
        <GuidedField
          topic="rankings"
          label="GitHub 仓库搜索链接"
          required
          term="搜索与趋势"
          v-slot="{ id }"
        >
          <AppInput
            :id
            type="url"
            aria-required="true"
            placeholder="粘贴 GitHub 仓库搜索链接"
            v-model.trim="draft.url"
            maxlength="1024"
            :aria-invalid="showLinkError || undefined"
            :aria-describedby="showLinkError ? 'board-link-error' : undefined"
            @blur="linkTouched = true"
          />
          <span id="board-link-error" v-if="showLinkError" class="input-problem" role="alert">
            {{ linkError }}
          </span>
        </GuidedField>
        <small>搜索条件将公开，请勿输入令牌或其他敏感信息。</small>
      </template>
      <label>
        <span class="required-label">榜单名称</span>
        <AppInput
          maxlength="20"
          aria-required="true"
          v-model.trim="draft.name"
          :aria-invalid="showNameError || undefined"
          :aria-describedby="showNameError ? 'board-name-error' : undefined"
          @blur="nameTouched = true"
        />
        <span id="board-name-error" v-if="showNameError" class="input-problem" role="alert">
          {{ nameError }}
        </span>
      </label>
      <GuidedField topic="rankings" label="默认模板" term="显示与模板" v-slot="{ id }">
        <AppSelect :id v-model="draft.template" aria-label="默认模板" :options="templates" />
      </GuidedField>
      <button class="quiet try-board" :disabled="!!invalid" @click="preview">试查预览</button>
      <RankingPoster
        v-if="busy || (sheet && !sheet.partial && sheet.items.length)"
        :data="busy ? undefined : sheet"
      />
      <template v-else-if="sheet">
        <p v-if="sheet.partial">上游结果不完整</p>
        <p v-else-if="!sheet.items.length">暂无匹配仓库</p>
      </template>
      <ActionGroup class="dialog-actions">
        <button class="quiet" @click="close">取消</button>
        <button class="primary" :disabled="!!invalid" @click="emit('apply', draft)">应用到草稿</button>
      </ActionGroup>
    </fieldset>
  </FormDialog>
</template>
<style scoped>
.try-board {
  justify-self: start;
  margin-block: 2px 4px;
}
</style>
