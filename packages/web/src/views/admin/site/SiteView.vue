<script setup lang="ts">
import { computed } from 'vue'
import { useSection } from '@/modules/admin/config/useDrafts'
import ConfigPanel from '@/modules/admin/config/ConfigPanel.vue'
import SiteInformation from './components/SiteInformation.vue'
import QrManager from './components/QrManager.vue'
import NoticeManager from './components/NoticeManager.vue'
import { siteProblem } from './validation'
const state = useSection('site')
const { value } = state
const invalid = computed(() => value.value && siteProblem(value.value))
</script>
<template>
  <div class="site-settings">
    <ConfigPanel :state :invalid>
      <template v-if="value">
        <SiteInformation :data="value" />
        <QrManager v-model="value.qrCodes" />
      </template>
    </ConfigPanel>
    <!-- 公告有独立的发布事务，配置读取失败或撤销草稿不应影响公告编辑。 -->
    <NoticeManager />
  </div>
</template>
<style scoped>
.site-settings,
.site-settings > :deep(fieldset) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
.site-settings > :deep(fieldset) {
  min-width: 0;
  border: 0;
  padding: 0;
  margin: 0;
}
.site-settings :deep([role='alert']) {
  color: var(--error);
}
</style>
