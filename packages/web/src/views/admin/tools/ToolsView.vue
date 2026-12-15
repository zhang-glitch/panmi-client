<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import WordList from '@/modules/admin/config/WordList.vue'
import OrderedList from '@/modules/admin/OrderedList.vue'
const state = useSection('tools')
const { value } = state
const code = ref(''),
  label = ref('')
const invalid = computed(() =>
  value.value?.suggestedTags.some((x) => x.length > 32) ? '建议标签最多 32 字' : '',
)
function remove(index: number) {
  if (confirm('删除该分类？有引用时请改为停用。')) value.value!.categories.splice(index, 1)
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
              <input
                :aria-label="'名称 ' + row.code"
                required
                pattern=".*\S.*"
                maxlength="32"
                v-model.trim="row.label"
              />
            </label>
            <label class="switch">
              <input type="checkbox" v-model="row.enabled" />
              启用
            </label>
            <button :disabled="value.categories.length === 1" @click="remove(index)">删除</button>
          </div>
        </template>
      </OrderedList>
      <form class="admin-row" @submit.prevent="add">
        <input
          aria-label="分类标识"
          class="grow"
          required
          maxlength="32"
          pattern="[a-z0-9_\-]+"
          placeholder="分类标识（小写英文、数字、_ 或 -）"
          v-model.trim="code"
        />
        <input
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
      </form>
      <div class="admin-grid">
        <label>
          每日投稿上限
          <input type="number" required min="1" max="100" v-model.number="value.dailySubmitLimit" />
        </label>
        <WordList label="建议标签" v-model="value.suggestedTags" />
        <WordList label="网址黑名单" v-model="value.urlBlacklist" />
      </div>
    </template>
  </ConfigPanel>
</template>
