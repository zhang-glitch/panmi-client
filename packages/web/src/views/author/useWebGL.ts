import { onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue'

// import() 不能取消。先解除组件对结果的等待，避免慢请求一直保留旧画布和页面。
export function waitForAsset<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel))
  })
}

// 获取上下文后到 Three.js 初始化完成前，渲染器还不能负责清理。
export function useWebGL<T extends { dispose(): void }>(
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  options: WebGLContextAttributes,
  create: (element: HTMLCanvasElement, signal: AbortSignal) => Promise<T | undefined>,
  failed: () => void,
) {
  const player = shallowRef<T>()
  const controller = new AbortController()
  const { signal } = controller
  let context: WebGL2RenderingContext | null = null
  function stop() {
    if (signal.aborted) return
    // 默认 AbortError 的调用栈会让未完成的模块请求间接保留整个组件。
    controller.abort('disposed')
    if (player.value) player.value.dispose()
    else if (context && !context.isContextLost?.())
      context.getExtension?.('WEBGL_lose_context')?.loseContext()
    player.value = undefined
    context = null
  }
  function fallback() {
    if (signal.aborted) return
    stop()
    failed()
  }
  onBeforeUnmount(stop)
  onMounted(async () => {
    const el = canvas.value!
    try {
      context = el.getContext('webgl2', options)
      if (!context) return fallback()
      const instance = await create(el, signal)
      if (signal.aborted) instance?.dispose()
      else player.value = instance
    } catch {
      fallback()
    }
  })
  return { player, fallback }
}
