// QR 版本 1～26、M 级纠错、单段字节模式的容量。版本 26 已能容纳 1024 字节。
const capacities = [
  14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666, 711,
  779, 857, 911, 997, 1059,
]

// 提前为二维码留出准确空间。第 1 版每边 21 格，逐版增加 4 格，两边各有 4 格白边。
export function prepareQr(url: string) {
  if (url.length > 1024) return
  const bytes = new TextEncoder().encode(url)
  if (bytes.length > 1024) return
  const versionIndex = capacities.findIndex((limit) => bytes.length <= limit)
  return { bytes, modules: 21 + 4 * versionIndex + 8 }
}
