import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'

/** 显式用于需要浏览器环境的测试，不对纯函数测试启动 DOM。 */
export function setupWeb() {
  enableAutoUnmount(afterEach)
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    document.documentElement.dataset.mode = 'system'
    window.setTheme = vi.fn()
  })
  afterEach(() => {
    localStorage.clear()
    vi.useRealTimers()
  })
}

/** 给组合函数提供与页面相同的 Vue 生命周期，并保留原始 ref。 */
export function mountLogic<T>(use: () => T) {
  let state!: T
  const view = mount({
    setup() {
      state = use()
      return () => null
    },
  })
  return { state, unmount: () => view.unmount() }
}

export function stubDialogs() {
  const proto = HTMLDialogElement.prototype
  Object.defineProperties(proto, {
    showModal: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = true
      },
    },
    close: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = false
      },
    },
  })
}
