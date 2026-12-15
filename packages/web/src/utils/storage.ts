export function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 隐私模式或空间不足时，仍保留当前页面的内存状态。
  }
}
