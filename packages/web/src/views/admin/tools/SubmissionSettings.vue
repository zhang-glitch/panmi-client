<script setup lang="ts">
import ActionGroup from '@/components/ActionGroup.vue'
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import { computed, ref } from 'vue'
import type { Tools } from '@/api/admin/config'
import FormDialog from '@/modules/admin/FormDialog.vue'
import AppInput from '@/components/AppInput.vue'
import WordList from '@/modules/admin/config/WordList.vue'
import { words } from '@/modules/admin/config/fields'
const props = defineProps<{ data: Tools }>()
const emit = defineEmits<{ close: [] }>()
const initial = {
  dailySubmitLimit: props.data.dailySubmitLimit,
  suggestedTags: [...props.data.suggestedTags],
  urlBlacklist: [...props.data.urlBlacklist],
}
const draft = ref({ ...initial })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(initial))
const invalid = computed(() =>
  words(draft.value.suggestedTags.join('，')).some((t) => t.length > 32) ? '建议标签最多 32 字' : '',
)
function apply() {
  if (invalid.value) return
  Object.assign(props.data, {
    dailySubmitLimit: draft.value.dailySubmitLimit,
    suggestedTags: words(draft.value.suggestedTags.join('，')),
    urlBlacklist: words(draft.value.urlBlacklist.join('，')),
  })
  emit('close')
}
</script>
<template>
  <FormDialog title="投稿设置" :dirty @close="emit('close')" v-slot="{ close }">
    <form @submit.prevent="apply">
      <fieldset>
        <GuidedField topic="tools" label="每日投稿上限" required v-slot="{ id }">
          <AppInput
            :id
            type="number"
            required
            min="1"
            max="100"
            v-model.number="draft.dailySubmitLimit"
          />
          <small class="hint">仅限普通用户，管理账号可直接发布。</small>
        </GuidedField>
        <WordList topic="tools" :problem="invalid" label="建议标签" v-model="draft.suggestedTags" />
        <WordList topic="tools" label="网址黑名单" v-model="draft.urlBlacklist" />
        <small class="hint">应用后需在工具库页面保存，与分类修改一起生效。</small>
        <ActionGroup class="dialog-actions">
          <button type="button" class="quiet" @click="close">取消</button>
          <button type="submit" class="primary" :disabled="!!invalid || !dirty">应用到草稿</button>
        </ActionGroup>
      </fieldset>
    </form>
  </FormDialog>
</template>
