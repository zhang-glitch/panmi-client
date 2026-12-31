// 仅声明原生页面实际需要的宿主接口，业务状态不依赖微信全局变量。
declare function App(options: object): void
declare function Page<T extends { data: object }>(
  options: T & ThisType<T & { setData(data: Partial<T['data']>, done?: () => void): void }>,
): void
interface PageObserver {
  relativeToViewport(margins: { bottom: number }): PageObserver
  observe(selector: string, callback: (entry: { intersectionRatio: number }) => void): void
  disconnect(): void
}
declare const wx: {
  createIntersectionObserver(page: object): PageObserver
  onNetworkStatusChange(listener: (event: { isConnected: boolean }) => void): void
  offNetworkStatusChange(listener: (event: { isConnected: boolean }) => void): void
  onAppHide(listener: () => void): void
  offAppHide(listener: () => void): void
  showModal(options: {
    title: string
    content: string
    confirmText: string
    confirmColor: string
    success(result: { confirm: boolean }): void
    fail(): void
  }): void
  compressImage(options: {
    src: string
    compressedWidth: number
    quality: number
    success(result: { tempFilePath: string }): void
    fail(): void
  }): void
  getFileSystemManager(): {
    readFile(options: {
      filePath: string
      encoding: 'base64'
      success(result: { data: string }): void
      fail(): void
    }): void
  }
  scanCode(options: {
    onlyFromCamera: boolean
    success(result: { path?: string }): void
    fail(error: { errMsg: string }): void
  }): void
  showActionSheet(options: {
    itemList: string[]
    success(res: { tapIndex: number }): void
    fail(): void
  }): void
  navigateTo(options: { url: string; fail?(): void }): void
  switchTab(options: { url: string }): void
  pageScrollTo(options: { scrollTop: number; duration: number }): void
  setClipboardData(options: { data: string; success?(): void; fail(): void }): void
  showToast(options: { title: string; icon: 'none' }): void
  login(options: { timeout: number; success(res: { code?: string }): void; fail(): void }): void
  request(options: {
    url: string
    method: 'GET' | 'POST' | 'DELETE' | 'PUT'
    header?: Record<string, string>
    timeout: number
    data?: unknown
    success(res: { statusCode: number; data: unknown }): void
    fail(): void
  }): { abort(): void }
}
