<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useCopy } from '@/components/useCopy'
import ManualCopyField from './ManualCopyField.vue'
import { prepareQr } from '../saveQr'

const props = defineProps<{
  drive: string
  title: string
  url: string
  code?: string
  opening: { x: number; y: number; time: number }
}>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const { copy, copied, manual, reset } = useCopy()
watch(() => props.code, reset)
const linkButton = ref<HTMLButtonElement>()
const codeButton = ref<HTMLButtonElement>()
function finishManual() {
  const button = manual.value === props.url ? linkButton : codeButton
  reset()
  button.value!.focus()
}
// 第二击可能命中刚出现的遮罩或码图。仅拦截开启位置的连续指针点击，不延迟其他操作。
function guardOpeningClick(event: MouseEvent) {
  const { x, y, time } = props.opening
  if (
    event.detail &&
    event.timeStamp - time < 500 &&
    Math.hypot(event.clientX - x, event.clientY - y) <= 6
  ) {
    event.preventDefault()
    event.stopPropagation()
  }
}
// 父级以原始链接为 key，重试沿用同一份字节和尺寸。
const payload = prepareQr(props.url)
const shown = ref(false)
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const closeButton = ref<HTMLButtonElement>()
const expanded = ref(false)
const error = ref('')

// 按整格缩放，避免密集二维码在分数像素处变形。横排时给操作区与内边距留出空间。
function availableSide() {
  // 另留 40px 给系统滚动条和两侧间距，避免浏览器压缩整格尺寸。
  const reserved = (window.innerWidth >= 1024 ? 358 : 270) + 40
  return Math.min(
    window.innerWidth - reserved,
    window.innerHeight * 0.94 - (window.innerHeight <= 480 ? 44 : 76),
  )
}
const room = ref(availableSide())
const scale = ref(Math.max(1, window.devicePixelRatio))
const short = ref(window.innerHeight <= 680)
function resize() {
  room.value = availableSide()
  scale.value = Math.max(1, window.devicePixelRatio)
  short.value = window.innerHeight <= 680
}
const sizes = computed(() => {
  const modules = payload?.modules ?? 1
  // 在物理像素上整格取值，避免 125% 缩放下每格只有 2.5 像素，密集码点被插值模糊。
  const unit = modules / scale.value
  const limit = Math.max(2, Math.floor(room.value / unit))
  const normal = Math.round(Math.max(4, 254 / modules) * scale.value)
  const large = Math.round(Math.max(6, 420 / modules) * scale.value)
  return { normal: Math.min(normal, limit) * unit, large: Math.min(large, limit) * unit }
})
const side = computed(() => (expanded.value ? sizes.value.large : sizes.value.normal))
const canZoom = computed(() => sizes.value.normal !== sizes.value.large)
let worker: Worker | undefined
let timeout: ReturnType<typeof setTimeout>
function stopWorker() {
  if (!worker) return
  worker.onmessage = worker.onerror = null
  worker.terminate()
  worker = undefined
}
function fail(message: string) {
  clearTimeout(timeout)
  stopWorker()
  ready.value = false
  error.value = message
}
function paint({ data }: MessageEvent<ImageData>) {
  stopWorker()
  clearTimeout(timeout)
  try {
    canvas.value!.getContext('2d')!.putImageData(data, 0, 0)
    ready.value = true
  } catch {
    fail('二维码显示失败')
  }
}
function generate() {
  if (error.value) closeButton.value!.focus()
  error.value = ''
  // 从请求脚本开始计时，直到收到像素数据。关闭弹窗会一并取消。
  timeout = setTimeout(() => fail('二维码加载超时'), 8000)
  try {
    worker = new Worker(new URL('../saveQr.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = paint
    worker.onerror = () => fail('二维码生成失败')
    worker.postMessage(payload!.bytes)
  } catch {
    fail('二维码生成失败')
  }
}
let frame: number
onMounted(() => {
  // 先让浏览器只布局原生弹窗和焦点按钮，内容在同一帧内补齐，避免同步排版整个二维码区。
  dialog.value!.showModal()
  window.addEventListener('resize', resize)
  frame = requestAnimationFrame(() => {
    if (!dialog.value!.open) return
    shown.value = true
    if (payload) generate()
  })
})
onScopeDispose(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', resize)
  clearTimeout(timeout)
  stopWorker()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="save-qr"
    :class="{ wide: payload && (side > 330 || expanded || short), expanded }"
    :style="{ '--side': side + 'px' }"
    aria-label="扫码保存"
    @click.capture="guardOpeningClick"
    @click.self="dialog!.close()"
    @close="$emit('close')"
  >
    <div class="scan-body">
      <button ref="closeButton" class="plain" type="button" aria-label="关闭" @click="dialog!.close()">
        <AppIcon name="close" :size="20" />
      </button>
      <template v-if="shown">
        <div class="scan-head">
          <h2>扫码保存</h2>
          <p v-if="!payload" role="alert">链接较长，请复制完整链接到手机打开</p>
          <p v-else>用手机扫码打开分享页，再保存到自己的网盘</p>
        </div>
        <div v-if="payload" class="scan-area">
          <div v-if="error" class="scan-placeholder">
            <strong role="alert">{{ error }}</strong>
            <p>可重试或复制链接到手机打开</p>
            <button type="button" class="primary" @click="generate">重新生成</button>
          </div>
          <div v-else-if="!ready" class="scan-placeholder generating" role="status">正在生成二维码…</div>
          <button
            v-show="ready"
            class="scan-frame"
            type="button"
            :disabled="!canZoom"
            :aria-label="!canZoom ? drive + '分享二维码' : expanded ? '缩小二维码' : '放大二维码'"
            @click="expanded = !expanded"
          >
            <canvas
              ref="canvas"
              role="img"
              :width="payload.modules"
              :height="payload.modules"
              :aria-label="drive + '分享二维码'"
            />
            <span v-if="canZoom" class="zoom">
              <AppIcon name="search" :size="14" />
              {{ expanded ? '缩小' : '放大' }}
            </span>
          </button>
        </div>
        <div class="scan-info">
          <div class="caption">
            <div :class="{ concealed: manual }">
              <div class="scan-drive">
                <AppIcon name="cloud" :size="17" />
                {{ drive }}
              </div>
              <h3 :title="title">{{ title }}</h3>
            </div>
            <ManualCopyField
              v-if="manual"
              :key="manual"
              :value="manual"
              :label="manual === url ? '分享链接' : '提取码'"
              @done="finishManual"
            />
          </div>
          <div class="scan-actions">
            <button ref="linkButton" class="primary copy-link" type="button" @click="copy(url, 'url')">
              <AppIcon :name="copied === 'url' ? 'check' : 'copy'" :size="16" />
              <span class="copy-label">{{ copied === 'url' ? '已复制链接' : '复制链接' }}</span>
            </button>
            <div v-if="code" class="scan-password">
              <span>提取码</span>
              <strong class="manual-code">{{ code }}</strong>
              <button
                ref="codeButton"
                type="button"
                :aria-label="copied === 'code' ? '已复制提取码' : '复制提取码'"
                @click="copy(code, 'code')"
              >
                <AppIcon :name="copied === 'code' ? 'check' : 'copy'" :size="16" />
              </button>
            </div>
          </div>
          <div v-if="!manual" role="status" class="visually-hidden">{{ copied ? '已复制' : '' }}</div>
        </div>
      </template>
    </div>
  </dialog>
</template>

<style scoped>
.save-qr {
  contain: layout paint;
  width: min(94vw, max(400px, var(--side) + 60px));
  max-width: calc(100% - 16px);
  max-height: 94dvh;
  padding: 0;
  border-radius: 24px;
  text-align: center;
}
.save-qr::backdrop {
  /* 避免低性能设备在出码时对整个页面重新采样。 */
  background: #071a36a6;
  backdrop-filter: none;
}
.scan-body {
  padding: 28px 26px 24px;
  background:
    radial-gradient(ellipse at 0 0, #4e9bff24, transparent 58%),
    radial-gradient(ellipse at 100% 25%, #3dbbb021, transparent 55%);
}
.plain {
  position: absolute;
  right: 10px;
  top: 10px;
  color: var(--muted);
}
p {
  margin: 8px auto 0;
  font-size: 14px;
  text-wrap: balance;
}
.scan-area {
  display: grid;
  place-items: center;
  min-height: 254px;
  margin: 18px auto 24px;
  width: min(100%, var(--side) + 4px);
}
.scan-placeholder,
.scan-frame {
  grid-area: 1 / 1;
  width: 100%;
  aspect-ratio: 1;
}
.scan-placeholder {
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 12px;
  border-radius: 20px;
  background: var(--surface);
  border: var(--edge);
  box-shadow: var(--soft);
}
.scan-placeholder .primary {
  margin-top: 18px;
  min-height: 40px;
  font-size: 14px;
}
.generating {
  gap: 14px;
  color: var(--secondary);
  font-size: 14px;
}
.generating::before {
  content: '';
  width: 26px;
  height: 26px;
  border: 3px solid var(--tint);
  border-top-color: var(--blue);
  border-right-color: var(--teal);
  border-radius: 50%;
}
@media (prefers-reduced-motion: no-preference) {
  .generating::before {
    animation: qr-spin 0.85s linear infinite;
  }
  @keyframes qr-spin {
    to {
      transform: rotate(1turn);
    }
  }
}
.scan-frame {
  position: relative;
  padding: 2px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--blue), transparent 32% 68%, var(--teal)), white;
  box-shadow: 0 8px 28px #10396516;
  cursor: zoom-in;
}
.scan-frame:disabled {
  opacity: 1;
  cursor: default;
}
.expanded .scan-frame:enabled {
  cursor: zoom-out;
}
.scan-frame canvas {
  image-rendering: pixelated;
  height: auto;
  display: block;
  width: 100%;
  aspect-ratio: 1;
  border-radius: 18px;
}
.zoom {
  position: absolute;
  top: calc(100% - 9px);
  display: flex;
  gap: 4px;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 11px;
  border: var(--edge);
  border-radius: 20px;
  background: var(--surface);
  color: var(--accent);
  box-shadow: var(--soft);
}
.scan-drive {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 0 auto 5px;
  color: var(--accent);
  font-size: 14px;
}
h3 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 16px;
}
.scan-actions,
.scan-password {
  display: flex;
  align-items: center;
  gap: 8px;
}
.scan-actions {
  margin-top: 14px;
  font-size: 14px;
}
.scan-actions > * {
  min-height: 44px;
  border-radius: 12px;
  flex: auto;
}
.copy-link {
  padding-inline: 12px;
}
.scan-password {
  min-width: 0;
  justify-content: center;
  padding-left: 12px;
  border: var(--edge);
  background: var(--surface);
  color: var(--secondary);
}
.scan-password > span,
.scan-password button {
  flex-shrink: 0;
}
.scan-password strong {
  font:
    bold 18px/1.4 Consolas,
    monospace;
  letter-spacing: 0.08em;
  color: var(--ink);
}
.scan-password button {
  width: 42px;
  min-height: 42px;
  border-radius: 10px;
  color: var(--accent);
}
.scan-password button:hover {
  background: var(--tint);
}
.caption {
  position: relative;
  padding-top: 10px;
  min-height: 68px;
}
.concealed {
  visibility: hidden;
}
.caption .manual-copy {
  position: absolute;
  inset: 0;
}
@media (max-height: 680px) {
  .scan-body {
    padding-block: 16px;
  }
  .scan-area {
    margin-block: 12px 22px;
  }
  .scan-actions {
    margin-top: 10px;
  }
}
/* 长链接和放大视图左右排布，避免说明与操作挤占二维码的高度。 */
@media (min-width: 721px) {
  .wide {
    width: calc(var(--side) + 358px);
  }
  .wide .scan-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 266px;
    align-items: center;
    gap: 0 32px;
    padding-block: 26px 36px;
  }
  .wide .scan-area {
    grid-area: 1 / 1 / 3 / 2;
    margin: 0;
  }
  .wide .scan-head {
    align-self: end;
    padding-top: 18px;
  }
  .wide .scan-info {
    align-self: start;
  }
  .wide .caption {
    padding-top: 16px;
  }
  .wide .scan-actions {
    flex-direction: column;
    align-items: stretch;
  }
}
@media (721px <= width < 1024px) {
  .wide {
    width: calc(var(--side) + 270px);
  }
  .wide .scan-body {
    grid-template-columns: minmax(0, 1fr) 216px;
    padding-inline: 16px;
    column-gap: 16px;
  }
}
@media (max-height: 480px) {
  .wide .scan-body {
    padding-block: 10px 24px;
  }
  .wide .scan-head {
    padding-top: 26px;
  }
  .wide .scan-area {
    min-height: 0;
  }
  .wide .caption {
    padding-top: 8px;
  }
}
/* 极矮横屏为底部操作留白，保留完整码图和可点击区域。 */
@media (max-height: 360px) {
  .wide .scan-head {
    padding-top: 14px;
  }
  .wide .scan-head p {
    margin-top: 4px;
  }
  .wide h3 {
    -webkit-line-clamp: 1;
    font-size: 15px;
  }
  .wide .scan-actions {
    margin-top: 6px;
    gap: 6px;
  }
  .wide .scan-actions > * {
    min-height: 40px;
  }
  .wide .scan-password button {
    min-height: 38px;
  }
}
</style>
