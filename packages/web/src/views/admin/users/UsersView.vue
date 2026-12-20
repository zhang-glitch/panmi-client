<script setup lang="ts">
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { useMembers } from './composables/useMembers'
import PageStatus from '@/modules/admin/PageStatus.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const roles = { user: '普通用户', admin: '管理员', super_admin: '超级管理员' }
const {
  changingRole,
  keyword,
  member,
  reason,
  delta,
  balance,
  notice,
  action,
  list,
  search,
  open,
  submit,
  error,
  busy,
} = useMembers()
const { rows, loading, cursor, error: listError, next } = list
</script>
<template>
  <div class="admin-row">
    <h2>用户管理</h2>
    <form class="admin-row" @submit.prevent="search">
      <AppInput class="filter" placeholder="昵称或用户 ID" v-model.trim="keyword" type="search" />
      <button class="quiet">查询</button>
    </form>
  </div>
  <p role="status">{{ notice }}</p>
  <div v-for="row in rows" :key="row.id" class="admin-entry admin-row">
    <div class="grow">
      <strong>{{ row.nickname }}</strong>
      · {{ roles[row.role] }} · {{ row.status === 'active' ? '正常' : '已封禁' }}
      <small>{{ row.id }}</small>
    </div>
    <strong>{{ row.balance }} 积分</strong>
    <button class="quiet" @click="open(row, '调整积分')">调整积分</button>
    <button
      v-if="
        session.user?.role === 'super_admin' && row.role !== 'super_admin' && row.status === 'active'
      "
      class="quiet"
      @click="open(row, row.role === 'user' ? '授予管理员' : '撤销管理员')"
    >
      {{ row.role === 'user' ? '授予管理员' : '撤销管理员' }}
    </button>
    <button
      :disabled="row.role === 'admin' || row.role === 'super_admin'"
      @click="open(row, row.status === 'active' ? '封禁' : '解封')"
    >
      {{ row.status === 'active' ? '封禁' : '解封' }}
    </button>
  </div>
  <PageStatus :loading :cursor :error="listError" :empty="!rows.length" @next="next" />
  <FormDialog
    v-slot="{ close: cancelDialog }"
    v-if="member"
    :title="action + ' · ' + member.nickname"
    :busy
    :dirty="!!reason || !!delta"
    @close="member = undefined"
  >
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <template v-if="action === '调整积分'">
          <label>
            调整积分（负数为扣减）
            <AppInput type="number" :min="-member.balance" required v-model.number="delta" />
          </label>
          <p>余额 {{ member.balance }} → {{ balance }}</p>
        </template>
        <template v-if="changingRole">
          <p>用户 ID · {{ member.id }}</p>
          <p>{{ roles[member.role] }} → {{ member.role === 'user' ? '管理员' : '普通用户' }}</p>
          <p>变更后，该用户的 Web 和小程序会话立即失效，需重新登录。</p>
        </template>
        <label>
          操作原因
          <AppTextarea required v-model.trim="reason" :maxlength="changingRole ? 200 : undefined" />
        </label>
        <p role="alert" v-if="error">{{ error }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <button
            class="primary"
            :disabled="!reason || (action === '调整积分' && (!delta || balance < 0))"
          >
            确认{{ action }}
          </button>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>
