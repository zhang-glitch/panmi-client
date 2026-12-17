<script setup lang="ts">
import { useSessionStore } from '@/stores/session'
import PortalHeader from '../portal/components/PortalHeader.vue'
import PortalNav from '../portal/components/PortalNav.vue'
import AdminWorkspace from './components/AdminWorkspace.vue'
const session = useSessionStore()
</script>
<template>
  <PortalHeader />
  <main class="admin-shell">
    <AdminWorkspace v-if="session.user && session.isAdmin" :key="session.user.id" />
    <section v-else class="admin-sheet">
      <h1>管理专区</h1>
      <p v-if="session.user" role="alert">当前账号没有管理权限</p>
      <button class="primary" v-else @click="session.login = true">管理员登录</button>
      <RouterLink to="/">返回首页</RouterLink>
    </section>
  </main>
  <PortalNav mobile />
</template>
<style src="./admin.css"></style>
