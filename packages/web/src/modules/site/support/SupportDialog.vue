<script setup lang="ts">
import { ref } from 'vue'
import SiteDialog from '../SiteDialog.vue'
import AppIcon from '@/components/AppIcon.vue'
import wechat from './wechat.jpg'
import alipay from './alipay.jpg'

defineEmits<{ close: [] }>()
const methods = [
  { label: '微信支付', src: wechat, name: 'wechat' },
  { label: '支付宝', src: alipay, name: 'alipay' },
]
const selected = ref(methods[0])
const failed = ref(false)
function select(method: (typeof methods)[number]) {
  selected.value = method
  failed.value = false
}
</script>

<template>
  <SiteDialog class="support-dialog" title="支持盘觅" @close="$emit('close')">
    <p class="intro">赞助自愿，不增加积分或解锁资料。</p>
    <div class="methods" role="group" aria-label="赞助方式">
      <button
        v-for="method in methods"
        :key="method.name"
        :class="method.name"
        :aria-pressed="selected.name === method.name"
        @click="select(method)"
      >
        <AppIcon :name="method.name === 'wechat' ? 'wechat' : 'scan'" :size="18" />
        {{ method.label }}
      </button>
    </div>
    <figure :key="selected.name">
      <p v-if="failed" role="alert">收款码未能加载，请稍后再试。</p>
      <img v-else :src="selected.src" :alt="selected.label + '收款码'" @error="failed = true" />
    </figure>
  </SiteDialog>
</template>
<style scoped>
dialog.support-dialog {
  width: min(398px, 92vw);
}
.intro {
  margin: 0 0 16px;
  font-size: 14px;
  line-height: 1.7;
}
.methods {
  display: flex;
  padding: 4px;
  background: var(--weak);
  border-radius: 14px;
}
.methods button {
  flex: 1;
  min-height: 40px;
  border-radius: 10px;
  font-size: var(--action-font-size);
  color: var(--secondary);
}
.methods button:hover {
  color: var(--ink);
}
.methods [aria-pressed='true'] {
  background: var(--surface);
  color: var(--ink);
  font-weight: 600;
  box-shadow: 0 2px 6px #0b284514;
}
.wechat svg {
  color: #0bb16b;
}
.alipay svg {
  color: #3885eb;
}
figure {
  margin: 16px 0 0;
  text-align: center;
}
img {
  display: block;
  margin: auto;
  max-width: 100%;
  height: clamp(230px, 42dvh, 370px);
  object-fit: contain;
  border-radius: 14px;
}
@media (max-width: 720px) {
  .methods button {
    min-height: 46px;
  }
  img {
    height: clamp(190px, 45dvh, 340px);
  }
}
</style>
