// 仅声明扫码页实际需要的宿主接口，业务状态不依赖微信全局变量。
declare function App(options: object): void
declare function Page<T extends { data: object }>(
  options: T & ThisType<T & { setData(data: Partial<T['data']>): void }>,
): void
declare const wx: {
  login(options: { timeout: number; success(res: { code?: string }): void; fail(): void }): void
  request(options: {
    url: string
    method: 'POST'
    timeout: number
    data: import('@panmi/shared').ScanDecision
    success(res: { statusCode: number; data: unknown }): void
    fail(): void
  }): { abort(): void }
}
