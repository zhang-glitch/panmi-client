export function formatBytes(bytes?: number) {
  if (bytes == null) return ''
  const i = Math.min(4, Math.max(0, Math.floor(Math.log2(bytes) / 10)))
  return Number((bytes / 1024 ** i).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}
export const formatDate = (time?: string) =>
  time ? new Date(time).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : ''
