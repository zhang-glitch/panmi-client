import type { Ranking } from '@/api/github'
import type { Template } from '../ranking'
import { scenes, specs } from './templates'
export type Sheet = Ranking & { template: Template }
export type Geometry = ReturnType<typeof posterGeometry>
// 使用统一的 1080 逻辑宽度，短榜每少一项只剪去一行高度。
export function posterGeometry(data: Sheet) {
  const id = scenes[data.template],
    [ink, , , full, head] = specs[id]
  const step = 140,
    count = data.items.length
  const height = full - (10 - count) * step
  const radius = ['stars', 'observatory', 'dev', 'office'].includes(id) ? 50 : id === 'code' ? 8 : 20
  const avatarInk = id === 'observatory' ? '#343264' : ink
  return { id, avatarInk, head, step, height, size: 74, center: 219, radius, start: head + 41 }
}
