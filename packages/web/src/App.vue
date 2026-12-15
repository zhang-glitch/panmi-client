<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import PortalLayout from '@/layouts/portal/PortalLayout.vue'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'

const LoginDialog = defineAsyncComponent(() => import('@/components/auth/LoginDialog.vue'))
const session = useSessionStore()
useSiteStore().load()
session.identify()
</script>

<template>
  <PortalLayout>
    <RouterView v-slot="{ Component, route }">
      <KeepAlive include="HomeView,SearchView">
        <component :is="Component" :key="route.path" />
      </KeepAlive>
    </RouterView>
  </PortalLayout>
  <LoginDialog v-if="session.login" />
</template>
