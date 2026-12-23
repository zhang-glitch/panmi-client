import { initial, detailModel } from './model'
Page({
  data: initial,
  model: undefined as ReturnType<typeof detailModel> | undefined,
  onLoad({ id }: { id: string }) {
    this.model = detailModel(id, (value) => this.setData(value))
  },
  onShow() {
    return this.retry()
  },
  retry() {
    return this.model!.read()
  },
  onHide() {
    this.model!.hide()
  },
  onUnload() {
    this.model!.hide()
  },
  login() {
    return this.model!.login()
  },
  unlock() {
    return this.model!.unlock()
  },
  credits() {
    this.model!.credits()
    wx.switchTab({ url: '/basic/account/index' })
  },
  copy() {
    this.model!.copy()
  },
  copyUrl() {
    this.model!.copy('plain')
  },
  copyCode() {
    this.model!.copy('code')
  },
})
