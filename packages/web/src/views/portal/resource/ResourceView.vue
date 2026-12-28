<script setup lang="ts">
import BrandLoading from '@/components/BrandLoading.vue'
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { formatDate, formatBytes } from '@/utils/format'
import AppIcon from '@/components/AppIcon.vue'
import ResourceAccess from './components/ResourceAccess.vue'
import UnlockGate from './components/UnlockGate.vue'
import { useResourceAccess } from './composables/useResourceAccess'

const props = defineProps<{ id: string }>()
const router = useRouter()
const session = useSessionStore()
const site = useSiteStore()
const { item, preview, link, busy, changed, insufficient, error, refresh, unlock, reconciling } =
  useResourceAccess(() => props.id)

const previous = history.state?.back
const fromAccount = previous?.startsWith('/account')
const fromSearch = previous?.startsWith('/search')
// 文案与实际去向保持一致：站内进入时回到来路，直接打开链接时回首页。
const backLabel = fromAccount ? '返回已解锁资源' : fromSearch ? '返回搜索' : '返回首页'
// 摘要可能先于 /me 识别到 Cookie。身份未核实前不展示余额或链接，也不重复提交解锁。
const needsIdentity = computed(
  () => item.value && !session.user && (item.value.isUnlocked || item.value.balance !== undefined),
)
watch(needsIdentity, (needed) => {
  if (needed) session.identify(undefined, 'recovery')
})
const retryButton = useTemplateRef<HTMLButtonElement>('retryButton')
async function verifyIdentity() {
  const focused = document.activeElement === retryButton.value
  await session.identify()
  await nextTick()
  // 倒计时和加载提示会替换按钮。只有焦点随按钮消失时才还焦。
  if (focused && document.activeElement === document.body)
    retryButton.value?.focus({ preventScroll: true })
}
function back() {
  if (fromAccount || fromSearch) router.back()
  else router.push('/')
}
</script>
<template>
  <div class="resource-wrap">
    <button class="return" @click="back">
      <AppIcon name="back" />
      {{ backLabel }}
    </button>
    <section class="resource-card">
      <template v-if="preview">
        <div class="resource-heading">
          <h1>{{ preview.title }}</h1>
          <span v-if="session.user && item?.isUnlocked" class="status">已解锁</span>
        </div>
        <div class="resource-meta">
          <span>
            <AppIcon name="source" :size="18" />
            {{ preview.source }}
          </span>
          <time v-if="preview.publishedAt">
            <AppIcon name="calendar" :size="18" />
            {{ formatDate(preview.publishedAt) }}
          </time>
          <span v-if="preview.sizeBytes != null">
            <AppIcon name="size" :size="18" />
            {{ formatBytes(preview.sizeBytes) }}
          </span>
        </div>
        <div class="provider">
          网盘服务
          <span class="provider-name">
            <AppIcon name="cloud" :size="18" />
            {{ site.driveLabel(preview.type) }}
          </span>
        </div>
        <ResourceAccess
          v-if="item && link && session.user"
          :resource-id="id"
          :drive-type="preview.type"
          :drive="site.driveLabel(preview.type)"
          :title="preview.title"
          :link="link"
          :status="item.reportStatus"
          @refresh="refresh"
        />
        <div v-else-if="needsIdentity" class="access resource-retry" role="status">
          <span v-if="session.retryIn">请求频繁，{{ session.retryIn }} 秒后自动重试</span>
          <BrandLoading v-else-if="session.identifying" compact>加载中…</BrandLoading>
          <template v-else>
            <span>
              <AppIcon name="info" :size="17" />
              加载失败
            </span>
            <button ref="retryButton" class="quiet" @click="verifyIdentity">
              <AppIcon name="retry" :size="17" />
              点击重试
            </button>
          </template>
        </div>
        <UnlockGate
          v-else-if="item && !item.isUnlocked"
          :signed-in="!!session.user"
          :cost="item.cost"
          :summary-balance="item.balance"
          :changed="changed"
          :insufficient
          :busy="busy"
          @login="session.login = true"
          @points="router.push('/account')"
          @unlock="unlock"
        />
        <div v-else-if="reconciling" class="access resource-retry">
          <BrandLoading compact>正在核对解锁结果…</BrandLoading>
        </div>
        <p v-else-if="!error"><BrandLoading compact /></p>
      </template>
      <p v-else-if="!error"><BrandLoading /></p>
      <div v-if="error && !reconciling" class="resource-retry resource-error" role="alert">
        <span>
          <AppIcon name="info" :size="17" />
          {{ error }}
        </span>
        <button class="quiet" @click="refresh">
          <AppIcon name="retry" :size="17" />
          刷新详情
        </button>
      </div>
    </section>
    <section v-if="preview" class="resource-note">
      <h2>
        <AppIcon name="info" :size="19" />
        说明
      </h2>
      <p>解锁后可查看分享链接。资料仍可用时，可在「个人中心」的「已解锁资源」中复看，无需重复扣分。</p>
      <p>
        原分享可能过期或被取消。如链接失效、提取码错误或内容不符，可在解锁后点「举报问题」。处理结果会发到站内消息。
      </p>
    </section>
  </div>
</template>

<style src="./resource.css"></style>
