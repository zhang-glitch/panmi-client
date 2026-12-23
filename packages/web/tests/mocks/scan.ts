import { vi } from 'vitest'

/** 由测试控制视口变化及后台任务的完成顺序，不向外发送链接。 */
export function stubScan() {
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    run(0)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const narrow = new EventTarget()
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => narrow),
  )
  const paint = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    putImageData: paint,
  } as unknown as CanvasRenderingContext2D)
  const worker = {
    terminate: vi.fn(),
    postMessage: vi.fn(),
    onmessage: vi.fn(),
    onerror: vi.fn(),
  }
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        return worker
      }
    },
  )
  return { narrow, worker, paint }
}
