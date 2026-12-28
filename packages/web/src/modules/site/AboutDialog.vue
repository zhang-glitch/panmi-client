<script setup lang="ts">
import { ref } from 'vue'
import InboxPanel from '@/modules/messages/InboxPanel.vue'
import AppIcon from '@/components/AppIcon.vue'

const visible = ref(false)
const about = ref<HTMLDialogElement>()
function open() {
  visible.value = true
  about.value?.showModal()
}
</script>
<template>
  <button @click="open"><slot>关于我们</slot></button>
  <dialog ref="about" @close="visible = false">
    <div class="dialoghead">
      <h2>关于盘觅</h2>
      <button class="plain" aria-label="关闭" @click="about?.close()"><AppIcon name="close" /></button>
    </div>
    <p>
      盘觅汇集公开频道和搜索站点的分享信息。你可以按网盘、发布时间筛选资料，也可以在工具库收藏和推荐实用工具。
    </p>
    <p>
      搜到的分享链接可能已过期。解锁前请先核对资料标题和网盘。盘觅仅供学习与技术交流，本站不存储文件、不提供下载。
    </p>
    <InboxPanel v-if="visible" public-only />
  </dialog>
</template>
