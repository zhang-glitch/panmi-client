<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ signedIn: boolean; cost: number; changed: boolean; busy: boolean }>()
const emit = defineEmits<{ login: []; points: []; unlock: [] }>()
const confirm = ref<HTMLDialogElement>()
function accept() {
  confirm.value?.close()
  emit('unlock')
}
</script>
<template>
  <div class="access gate">
    <h3>查看分享链接</h3>
    <p v-if="changed" role="status">报价已变化，请重新确认。</p>
    <p>本次解锁需 {{ cost }} 积分，解锁后可免费复看。</p>
    <div class="resource-actions">
      <button v-if="!signedIn" class="primary" @click="emit('login')">登录后查看</button>
      <template v-else>
        <button class="primary" :disabled="busy" @click="confirm?.showModal()">解锁链接</button>
        <button class="quiet" @click="emit('points')">查看积分</button>
      </template>
    </div>
  </div>
  <dialog ref="confirm">
    <h2>确认解锁</h2>
    <p>确认使用 {{ cost }} 积分查看分享链接？</p>
    <div class="buttonrow">
      <button class="quiet" @click="confirm?.close()">取消</button>
      <button class="primary" :disabled="busy" @click="accept">确认解锁</button>
    </div>
  </dialog>
</template>
