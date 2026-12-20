<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import { useConfirm } from '@/components/useConfirm'
import { computed } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import WordList from '@/modules/admin/config/WordList.vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
const state = useSection('tools')
const { value } = state
const { categoryCode: code, categoryName: label } = state
const invalid = computed(() =>
  value.value?.suggestedTags.some((x) => x.length > 32) ? '建议标签最多 32 字' : '',
)
async function remove(index: number) {
  if (
    await ask(
      '从草稿移除“' + value.value!.categories[index].label + '”？保存后生效。有引用时请改为停用。',
      '删除分类',
    )
  )
    value.value!.categories.splice(index, 1)
}
function add() {
  const rows = value.value!.categories
  rows.push({
    code: code.value,
    label: label.value,
    enabled: true,
    order: Math.max(...rows.map((x) => x.order)) + 1,
  })
  code.value = label.value = ''
}
const ask = useConfirm()
</script>
<template>
  <ConfigPanel :state :invalid>
    <template v-if="value">
      <div class="admin-row">
        <h2>工具库配置</h2>
        <div class="admin-row">
          <RouterLink class="quiet" to="/admin/rankings">GitHub 榜单</RouterLink>
          <RouterLink class="quiet" to="/admin/review">工具审核 →</RouterLink>
        </div>
      </div>
      <h3>工具分类</h3>
      <OrderedList
        :items="value.categories"
        :identify="(x) => x.code"
        @change="value.categories = $event"
      >
        <template #default="{ row, index }">
          <div class="admin-row grow">
            <label class="grow">
              {{ row.code }}
              <AppInput
                :aria-label="'名称 ' + row.code"
                required
                pattern=".*\S.*"
                maxlength="32"
                v-model.trim="row.label"
              />
            </label>
            <label class="switch">
              <AppSwitch v-model="row.enabled" :aria-label="'启用分类 ' + row.label" />
              启用
            </label>
            <button
              class="remove-category danger"
              :disabled="value.categories.length === 1"
              @click="remove(index)"
            >
              删除
            </button>
          </div>
        </template>
      </OrderedList>
      <form class="admin-row pending-entry" @submit.prevent="add">
        <AppInput
          aria-label="分类标识"
          class="grow"
          required
          maxlength="32"
          pattern="[a-z0-9_\-]+"
          validation-hint="请使用小写英文、数字、下划线或连字符"
          placeholder="分类标识（小写英文、数字、_ 或 -）"
          v-model.trim="code"
        />
        <AppInput
          aria-label="分类名称"
          required
          maxlength="32"
          placeholder="分类名称"
          v-model.trim="label"
        />
        <button
          class="quiet"
          :disabled="!code || !label || value.categories.some((x) => x.code === code)"
        >
          新增分类
        </button>
        <small role="alert" v-if="code && value.categories.some((x) => x.code === code)">
          分类标识已存在
        </small>
        <button type="button" class="link" v-if="code || label" @click="code = label = ''">
          清空输入
        </button>
      </form>
      <div class="admin-grid">
        <label>
          每日投稿上限
          <AppInput type="number" required min="1" max="100" v-model.number="value.dailySubmitLimit" />
        </label>
        <WordList label="建议标签" v-model="value.suggestedTags" />
        <WordList label="网址黑名单" v-model="value.urlBlacklist" />
      </div>
    </template>
  </ConfigPanel>
</template>

<style scoped>
.remove-category {
  margin-left: 8px;
  color: var(--error);
  padding: 0 10px;
  min-height: 40px;
  border-left: var(--edge);
}
@media (max-width: 520px) {
  .admin-row:has(> .remove-category) > .grow {
    flex-basis: 100%;
  }
  .remove-category {
    margin-left: auto;
  }
}
</style>
