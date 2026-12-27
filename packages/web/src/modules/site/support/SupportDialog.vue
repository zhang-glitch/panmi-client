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
    <p class="intro">感谢你支持盘觅的日常维护。赞助自愿，金额随心，不增加积分或解锁资料。</p>
    <div class="methods" role="group" aria-label="赞助方式">
      <button
        v-for="method in methods"
        :key="method.name"
        :class="method.name"
        :aria-pressed="selected.name === method.name"
        @click="select(method)"
      >
        <AppIcon :name="method.name === 'wechat' ? 'official_account' : 'scan'" :size="18" />
        {{ method.label }}
      </button>
    </div>
    <figure :key="selected.name">
      <p v-if="failed" role="alert">收款码未能加载，请稍后再试。</p>
      <img v-else :src="selected.src" :alt="selected.label + '收款码'" @error="failed = true" />
      <figcaption v-if="!failed">
        <span>可保存图片或用另一台设备扫码，付款前请核对收款人。</span>
        <a :href="selected.src" :download="'panmi-' + selected.name + '.jpg'">
          <AppIcon name="download" :size="16" />
          保存收款码
        </a>
      </figcaption>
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
  font-size: 14px;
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
figcaption {
  margin-top: 12px;
  color: var(--secondary);
  font-size: 13px;
}
figcaption span {
  display: block;
  text-wrap: balance;
}
figcaption a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  background: var(--weak);
  padding: 0 16px;
  border-radius: 12px;
  gap: 6px;
  color: var(--accent);
  font-size: 14px;
  margin: 10px 0 -6px;
}
figcaption a:hover {
  background: var(--tint);
}
</style>
