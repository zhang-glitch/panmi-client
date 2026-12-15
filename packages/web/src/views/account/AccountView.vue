<script setup lang="ts">
import { ref } from 'vue'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { usePoints } from './usePoints'

const session = useSessionStore()
const { code, points, busy, status, refresh, checkIn, exchange } = usePoints(() => session.user?.id)
const leaving = ref(false)

async function logout() {
  leaving.value = true
  try {
    await session.signOut()
  } catch (e) {
    status.value = errorMessage(e)
  } finally {
    leaving.value = false
  }
}
</script>
<template>
  <div class="resource-wrap stack">
    <h1>个人中心</h1>
    <section class="resource-card stack">
      <template v-if="session.user">
        <h2>{{ session.user.nickname }}</h2>
        <template v-if="points">
          <h3>积分余额　{{ points.balance }}</h3>
          <button class="primary" :disabled="leaving || busy || points.signedToday" @click="checkIn">
            {{ points.signedToday ? '今日已签到' : '今日签到' }}
          </button>
          <form class="stack" @submit.prevent="exchange">
            <input
              aria-label="兑换码"
              required
              maxlength="50"
              placeholder="输入兑换码"
              :disabled="leaving || busy"
              v-model.trim="code"
            />
            <button class="quiet" :disabled="leaving || busy || !code">兑换积分</button>
          </form>
        </template>
        <button v-else :disabled="busy || leaving" @click="refresh">刷新积分</button>
        <button :disabled="leaving || busy" @click="logout">退出登录</button>
        <p role="status">{{ status }}</p>
      </template>
      <button v-else class="primary" @click="session.login = true">登录查看个人中心</button>
    </section>
  </div>
</template>
