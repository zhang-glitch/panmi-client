<script setup lang="ts">
import { ref } from 'vue'
import { useSiteStore } from '@/stores/site'
import InboxPanel from '@/modules/messages/InboxPanel.vue'
import AppIcon from '@/components/AppIcon.vue'

const site = useSiteStore()
const visible = ref(false)
const about = ref<HTMLDialogElement>()
function open() {
  visible.value = true
  about.value?.showModal()
}
</script>
<template>
  <button @click="open">关于我们</button>
  <dialog ref="about" @close="visible = false">
    <div class="dialoghead">
      <h2>关于盘觅</h2>
      <button class="plain" aria-label="关闭" @click="about?.close()"><AppIcon name="close" /></button>
    </div>
    <p>
      盘觅是云端资料检索与发现工具，仅供学习与技术交流。本站不存储文件，不提供下载，也不保证链接有效性。
    </p>
    <InboxPanel v-if="visible" public-only />
    <figure v-for="q in site.config?.site.qrCodes" :key="q.id">
      <img :src="q.imageUrl" width="160" :alt="q.name" />
      <figcaption>{{ q.name }}</figcaption>
    </figure>
  </dialog>
</template>
