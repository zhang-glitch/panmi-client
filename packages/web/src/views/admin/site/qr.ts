import { requestId } from '@/utils/requestId'
import type { QrEntry } from '@/api/admin/site'
export const types = { official_account: '公众号', mini_program: '小程序', other: '其他' }
export function newCode(rows: QrEntry[]): QrEntry {
  return {
    id: requestId(),
    // 存量配置可能保留不连续的序号，新增入口始终追加在末尾。
    order: Math.max(0, ...rows.map((row) => row.order)) + 1,
    type: 'official_account',
    enabled: true,
    name: '',
    shortName: '',
    description: '',
    imageKey: '',
  }
}
// 预检只负责尽早反馈。上传后仍由服务端检查实际文件内容、动画和尺寸并生成素材键。
export async function previewFile(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('请选择 PNG、JPEG 或 WebP 图片')
  if (file.size > 2 * 1024 * 1024) throw Error('图片不能超过 2 MiB')
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw Error('图片无法解码，请重新选择')
  }
  if ([image.naturalWidth, image.naturalHeight].some((n) => n < 256 || n > 2048)) {
    URL.revokeObjectURL(url)
    throw Error('宽高均须在 256 到 2048 像素之间')
  }
  return url
}
