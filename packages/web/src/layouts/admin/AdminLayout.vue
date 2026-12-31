<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { usePhone } from '@/components/usePhone'
import { useTemplateRef } from 'vue'

import { useSessionStore } from '@/stores/session'
import PortalHeader from '../portal/components/PortalHeader.vue'
import PortalNav from '../portal/components/PortalNav.vue'
import AdminWorkspace from './components/AdminWorkspace.vue'
const phone = usePhone()
const session = useSessionStore()
const workspace = useTemplateRef<InstanceType<typeof AdminWorkspace>>('workspace')
async function beforeSwitch() {
  return workspace.value ? workspace.value.canLeave() : true
}
</script>
<template>
  <PortalHeader :before-switch="beforeSwitch" />
  <main class="admin-shell">
    <AdminWorkspace ref="workspace" v-if="session.user && session.isAdmin" :key="session.user.id" />
    <section v-else class="admin-sheet admin-gate">
      <h1>管理专区</h1>
      <p v-if="session.user" role="alert">当前账号没有管理权限</p>
      <BrandLoading v-else-if="session.identifying" compact>正在确认管理员身份…</BrandLoading>
      <button class="primary" v-else @click="session.login = true">管理员登录</button>
      <RouterLink class="quiet" to="/">返回首页</RouterLink>
    </section>
  </main>
  <PortalNav mobile :admin-menu="phone && !!workspace" @menu="workspace?.showMenu()" />
</template>
<style>
@import './admin.css';
@import './workspace.css';
@import './controls.css';
@import './phone.css';
</style>
