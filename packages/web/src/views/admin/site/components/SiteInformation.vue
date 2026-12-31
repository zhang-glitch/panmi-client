<script setup lang="ts">
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import AppSelect from '@/components/AppSelect.vue'
import type { SiteFields } from '@/api/admin/site'
import WordList from '@/modules/admin/config/WordList.vue'
import type { siteIssues } from '../validation'
defineProps<{ data: SiteFields; guidance?: boolean; issues: ReturnType<typeof siteIssues> }>()
</script>
<template>
  <section v-if="!guidance">
    <div class="site-fields identity-fields">
      <label>
        <span class="required-label">站点名称</span>
        <AppInput
          v-model.trim="data.siteName"
          required
          maxlength="32"
          :aria-invalid="issues.siteName ? 'true' : undefined"
          :aria-describedby="issues.siteName ? 'siteName-error' : undefined"
        />
        <span v-if="issues.siteName" class="input-problem" id="siteName-error">
          {{ issues.siteName }}
        </span>
      </label>
      <label>
        站点标语
        <AppInput v-model.trim="data.slogan" maxlength="100" />
      </label>
      <GuidedField topic="site" label="新用户默认主题" term="默认主题" v-slot="{ id }">
        <AppSelect
          :id
          v-model="data.defaultTheme"
          aria-label="默认主题"
          :options="{ system: '跟随系统', light: '亮色', dark: '暗色' }"
        />
      </GuidedField>
    </div>
    <div class="site-fields words">
      <label>
        <span class="admin-row">
          <span class="required-label">免责声明</span>
          <small :class="{ 'near-limit': data.disclaimer.length >= 1800 }">
            {{ data.disclaimer.length }} / 2000
          </small>
        </span>
        <AppTextarea
          :rows="4"
          v-model.trim="data.disclaimer"
          required
          maxlength="2000"
          :aria-invalid="issues.disclaimer ? 'true' : undefined"
          :aria-describedby="issues.disclaimer ? 'disclaimer-error' : undefined"
        />
        <span v-if="issues.disclaimer" class="input-problem" id="disclaimer-error">
          {{ issues.disclaimer }}
        </span>
      </label>
      <WordList
        topic="site"
        :rows="4"
        :problem="issues.hotKeywords"
        v-model="data.hotKeywords"
        label="种子热词（逗号分隔）"
      />
    </div>
  </section>
  <section v-else>
    <div class="site-fields">
      <GuidedField topic="site" label="首次使用提示" v-slot="{ id }">
        <AppTextarea
          :id
          v-model.trim="data.firstVisitTip"
          :autosize="{ minRows: 2, maxRows: 5 }"
          maxlength="200"
        />
      </GuidedField>
      <GuidedField topic="site" label="积分不足引导" v-slot="{ id }">
        <AppTextarea
          :id
          v-model.trim="data.insufficientPointsText"
          :autosize="{ minRows: 2, maxRows: 5 }"
          maxlength="500"
        />
      </GuidedField>
      <GuidedField topic="site" label="意见反馈 · 留空隐藏" term="反馈入口" v-slot="{ id }">
        <AppInput
          :id
          v-model.trim="data.feedbackTarget"
          maxlength="500"
          placeholder="邮箱或 https:// 地址"
          :aria-invalid="issues.feedbackTarget ? 'true' : undefined"
          :aria-describedby="issues.feedbackTarget ? 'feedbackTarget-error' : undefined"
        />
        <span v-if="issues.feedbackTarget" class="input-problem" id="feedbackTarget-error">
          {{ issues.feedbackTarget }}
        </span>
      </GuidedField>
    </div>
  </section>
</template>
<style scoped>
.site-fields {
  display: grid;
  gap: 12px 16px;
  align-items: start;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.site-fields > label,
.site-fields > :deep(.guided-field),
.site-fields > :deep(.word-setting) {
  grid-template-rows: minmax(28px, auto) auto;
  align-items: center;
  row-gap: 6px;
}
.words {
  margin-top: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.words :deep(textarea) {
  min-height: 96px;
  resize: vertical;
}
small {
  font-weight: 400;
  color: var(--muted);
}
@media (max-width: 760px) {
  .site-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .site-fields {
    row-gap: 10px;
  }
  /* 短字段同行，声明、热词、提示等长文本仍用全宽。 */
  .site-fields.identity-fields > label,
  .site-fields.identity-fields > :deep(.guided-field) {
    display: grid;
    grid-template-columns: 124px minmax(0, 1fr);
    grid-template-rows: auto;
    align-items: center;
    gap: 4px 6px;
  }
  .site-fields.identity-fields > label {
    grid-template-columns: 70px minmax(0, 1fr);
  }
  .identity-fields > label :deep(.el-input__wrapper) {
    padding-inline: 8px;
  }
  .identity-fields .input-problem {
    grid-column: 1/-1;
  }
}
</style>
