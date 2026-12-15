export function formatBytes(bytes?: number) {
  if (bytes == null) return ''
  const i = Math.min(4, Math.max(0, Math.floor(Math.log2(bytes) / 10)))
  return Number((bytes / 1024 ** i).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}
export const formatDate = (time?: string) =>
  time ? new Date(time).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : ''

// 运营列表按北京时间展示提交时间，跨时区审核时保持一致。
export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
