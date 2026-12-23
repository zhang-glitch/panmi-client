import { expect, test, vi } from 'vitest'
import { encode } from 'uqr'

import { prepareQr } from '@/views/portal/resource/saveQr'

test('所有尺寸切换点的预留格数都与字节模式实际输出相符', () => {
  let previous = 0
  for (let n = 1; n <= 1024; n++) {
    const { modules, bytes } = prepareQr('A'.repeat(n))!
    if (modules !== previous || n === 1024) {
      const size = (length: number) =>
        encode(Array.from(bytes.slice(0, length)), { ecc: 'M', border: 4 }).size
      if (previous) expect(size(n - 1)).toBe(previous)
      expect(size(n)).toBe(modules)
    }
    previous = modules
  }
})

test('后台编码仅传递黑白像素缓冲区，包含完整白边', async () => {
  const postMessage = vi.fn()
  vi.stubGlobal('self', { postMessage })
  vi.stubGlobal(
    'ImageData',
    class {
      data: Uint8ClampedArray
      constructor(width: number, height: number) {
        this.data = new Uint8ClampedArray(width * height * 4)
      }
    },
  )
  await import('@/views/portal/resource/saveQr.worker')
  const url = 'https://example.test/s/?a=%2F&b=文档#abc'
  const { modules, bytes } = prepareQr(url)!
  self.onmessage!(new MessageEvent('message', { data: bytes }))
  const [{ data }, options] = postMessage.mock.calls[0]
  expect(options.transfer[0]).toBe(data.buffer)
  expect(data.length).toBe(modules * modules * 4)
  const expected = encode(Array.from(bytes), { ecc: 'M', border: 4 })
  expect(Array.from(data)).toEqual(
    expected.data.flatMap((row) =>
      row.flatMap((black) => (black ? [0, 0, 0, 255] : [255, 255, 255, 255])),
    ),
  )
})
