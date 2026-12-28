<script setup lang="ts">
import { computed } from 'vue'
import GuidedField from '@/modules/admin/config/GuidedField.vue'
import ConfigHelp from '@/modules/admin/ConfigHelp.vue'
import AppIcon from '@/components/AppIcon.vue'
import { ElDropdown, ElDropdownMenu, ElDropdownItem } from 'element-plus'
import { useCopy } from '@/components/useCopy'
import type { Member } from '@/api/admin/users'
import BrandLoading from '@/components/BrandLoading.vue'
import SuccessFeedback from '@/components/SuccessFeedback.vue'
import ActionButton from '@/components/ActionButton.vue'
import AppInput from '@/components/AppInput.vue'
import AppTextarea from '@/components/AppTextarea.vue'
import { useMembers } from './composables/useMembers'
import PageStatus from '@/modules/admin/PageStatus.vue'
import FormDialog from '@/modules/admin/FormDialog.vue'
import { useSessionStore } from '@/stores/session'

const { copied, copy, manual } = useCopy()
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
const { replacing, rows, loading, cursor, error: listError, next } = list
const exceedsBalance = computed(() => balance.value > Number.MAX_SAFE_INTEGER)
function canChangeRole(row: Member) {
  return session.user?.role === 'super_admin' && row.role !== 'super_admin' && row.status === 'active'
}
function clear() {
  keyword.value = ''
  search()
}
</script>
<template>
  <div class="members-head">
    <div class="guided-heading">
      <h2>用户管理</h2>
      <ConfigHelp topic="users" />
    </div>
    <form class="member-search" @submit.prevent="search">
      <AppInput
        placeholder="搜索昵称或用户 ID"
        aria-label="昵称或用户 ID"
        v-model.trim="keyword"
        clearable
        @clear="clear"
        type="text"
      />
      <button class="primary">查询</button>
    </form>
  </div>
  <SuccessFeedback v-model="notice" />
  <div class="refresh-region members" :aria-busy="replacing">
    <BrandLoading v-if="replacing" class="refresh-progress" />
    <div v-if="rows.length" class="member-row member-head" aria-hidden="true">
      <span>用户信息</span>
      <span>角色</span>
      <span>账号状态</span>
      <span>积分余额</span>
      <span>操作</span>
    </div>
    <article v-for="row in rows" :inert="replacing" :key="row.id" class="member-row">
      <div class="person">
        <span class="avatar" aria-hidden="true">{{ Array.from(row.nickname || '用')[0] }}</span>
        <div>
          <strong>{{ row.nickname }}</strong>
          <button class="member-id" :aria-label="'复制用户 ID ' + row.id" @click="copy(row.id)">
            <span>{{ row.id }}</span>
            <AppIcon :name="copied === row.id ? 'check' : 'copy'" :size="14" />
          </button>
          <small v-if="manual === row.id" role="status">请手动复制 {{ row.id }}</small>
        </div>
      </div>
      <span class="member-role" :class="{ privileged: row.role !== 'user' }">{{ roles[row.role] }}</span>
      <span class="member-state" :class="{ banned: row.status !== 'active' }">
        {{ row.status === 'active' ? '正常' : '已封禁' }}
      </span>
      <strong class="member-points">
        {{ row.balance.toLocaleString('zh-CN') }}
        <small>积分</small>
      </strong>
      <div class="member-actions">
        <button class="adjust" @click="open(row, '调整积分')">调整积分</button>
        <ElDropdown
          v-if="canChangeRole(row) || row.role === 'user'"
          trigger="click"
          placement="bottom-end"
          popper-class="admin-more-menu"
          :teleported="false"
          :persistent="true"
        >
          <button class="more-actions" type="button" :aria-label="'更多操作 ' + row.nickname">
            <AppIcon name="more" />
          </button>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem
                v-if="canChangeRole(row)"
                @click="open(row, row.role === 'user' ? '授予管理员' : '撤销管理员')"
              >
                {{ row.role === 'user' ? '授予管理员' : '撤销管理员' }}
              </ElDropdownItem>
              <ElDropdownItem
                v-if="row.role === 'user'"
                :class="{ destructive: row.status === 'active' }"
                @click="open(row, row.status === 'active' ? '封禁' : '解封')"
              >
                {{ row.status === 'active' ? '封禁' : '解封' }}
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </div>
    </article>
  </div>
  <PageStatus v-if="!replacing" :loading :cursor :error="listError" :empty="!rows.length" @next="next">
    <button v-if="keyword" class="link" @click="clear">查看全部用户</button>
  </PageStatus>
  <FormDialog
    :error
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
          <GuidedField
            topic="users"
            label="调整积分（负数为扣减）"
            term="调整积分"
            required
            v-slot="{ id }"
          >
            <AppInput
              :id
              type="number"
              :min="-member.balance"
              required
              v-model.number="delta"
              :aria-invalid="exceedsBalance || (delta === 0 && !!reason) || undefined"
              :aria-describedby="exceedsBalance ? 'balance-limit' : delta === 0 && reason ? 'zero-change' : undefined"
            />
            <span v-if="delta === 0 && reason" id="zero-change" role="alert" class="input-problem">
              调整积分不能为 0
            </span>
            <span v-if="exceedsBalance" id="balance-limit" role="alert" class="input-problem">
              调整后余额超过上限，请减少积分
            </span>
          </GuidedField>
          <div class="balance-preview">
            <span>积分余额</span>
            <strong :class="{ negative: balance < 0 || exceedsBalance }">
              {{ member.balance }} → {{ exceedsBalance ? '超出上限' : balance }}
            </strong>
          </div>
        </template>
        <template v-if="changingRole">
          <p>用户 ID · {{ member.id }}</p>
          <p>{{ roles[member.role] }} → {{ member.role === 'user' ? '管理员' : '普通用户' }}</p>
          <p>变更后，该用户的 Web 和小程序会话立即失效，需重新登录。</p>
        </template>
        <label>
          <span class="required-label">操作原因</span>
          <AppTextarea
            placeholder="请填写本次操作的原因"
            required
            v-model.trim="reason"
            :maxlength="changingRole ? 200 : undefined"
          />
        </label>
        <div class="dialog-actions">
          <button type="button" class="quiet" @click="cancelDialog">取消</button>
          <ActionButton
            :busy
            class="primary"
            :disabled="
              !reason ||
              (action === '调整积分' &&
                (!delta || !Number.isSafeInteger(delta) || !Number.isSafeInteger(balance) || balance < 0))
            "
          >
            确认{{ action }}
          </ActionButton>
        </div>
      </fieldset>
    </form>
  </FormDialog>
</template>

<style scoped>
.balance-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--bg);
  color: var(--secondary);
  font-size: 13px;
}
.balance-preview strong {
  color: var(--accent);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.balance-preview .negative {
  color: var(--error);
}
.members-head,
.member-search,
.person,
.member-state,
.member-actions {
  display: flex;
  align-items: center;
}
.members-head {
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.member-search {
  gap: 10px;
  width: min(365px, 100%);
}
.member-search .app-input {
  min-width: 0;
  flex: 1;
}
.member-search .primary {
  flex: none;
}
.member-row {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 2.2fr) 1fr 1fr 1fr 136px;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: var(--edge);
}
.member-row:last-child {
  border: 0;
  padding-bottom: 0;
}
.member-head {
  font-size: 13px;
  background: var(--weak);
  border: 0;
  border-radius: 10px;
  padding-block: 8px;
  font-weight: 600;
  color: var(--secondary);
}
@media (min-width: 821px) {
  .member-row > :not(:first-child) {
    justify-self: center;
  }
  article.member-row:hover {
    background: color-mix(in srgb, var(--accent) 3%, var(--surface));
  }
}
.person {
  gap: 12px;
}
.person > div {
  min-width: 0;
}
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--tint);
  color: var(--accent);
  font-weight: 600;
  font-size: 16px;
}
.person strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
}
.members .person .member-id {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  min-height: 32px;
  color: var(--muted);
  font-size: 12px;
  justify-content: flex-start;
}
.member-id span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.member-id svg {
  flex: none;
}
.privileged {
  color: var(--accent);
}
.member-state {
  gap: 7px;
  color: var(--secondary);
  font-size: 13px;
}
.member-state::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #20af85;
}
.member-state.banned {
  color: var(--error);
}
.member-state.banned::before {
  background: currentColor;
}
.member-points {
  font-weight: 600;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.member-points small {
  color: var(--muted);
  font-weight: 400;
  font-size: 12px;
  display: none;
}
.member-actions {
  gap: 6px;
}
@media (min-width: 821px) {
  .member-actions .adjust:only-child {
    margin-right: 46px;
  }
}
.member-actions .adjust,
.member-actions .more-actions {
  min-height: 40px;
  border-radius: 10px;
}
.member-actions .adjust {
  padding-inline: 12px;
  background: var(--weak);
  font-size: 13px;
  font-weight: 500;
}
.member-actions .more-actions {
  width: 40px;
  color: var(--secondary);
}
.member-actions .more-actions:enabled:hover,
.member-actions .more-actions[aria-expanded='true'] {
  background: var(--tint);
  color: var(--accent);
}
@media (max-width: 820px) {
  .members-head {
    margin-bottom: 12px;
  }
  .member-row {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'user user' 'role state' 'points actions';
    gap: 3px 8px;
  }
  .member-head {
    display: none;
  }
  .person {
    grid-area: user;
    gap: 9px;
  }
  .member-role {
    grid-area: role;
    font-size: 13px;
  }
  .member-state {
    grid-area: state;
    justify-self: end;
  }
  .member-points {
    grid-area: points;
  }
  .member-points small {
    display: inline;
  }
  .member-actions {
    grid-area: actions;
    justify-self: end;
  }
  .members .person .member-id {
    min-height: 34px;
  }
  .member-actions .adjust {
    background: var(--tint);
  }
  .member-row {
    padding: 10px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--surface);
    margin-top: 8px;
  }
  .member-row:last-child {
    border: var(--edge);
    padding-bottom: 10px;
  }
}
</style>
