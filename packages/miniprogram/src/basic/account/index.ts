import { initial, accountModel } from './model'
import type { Input } from '../state'
Page({
  data: initial,
  model: undefined as ReturnType<typeof accountModel> | undefined,
  onLoad() {
    this.model = accountModel((value) => this.setData(value))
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
    return this.model!.act('login')
  },
  logout() {
    return this.model!.act('logout')
  },
  sign() {
    return this.model!.act('sign')
  },
  redeem() {
    return this.model!.act('redeem')
  },
  open() {
    this.model!.open()
  },
  close() {
    this.model!.close()
  },
  input(e: Input) {
    this.model!.input(e.detail.value)
  },
  resume() {
    wx.navigateTo({ url: '/basic/detail/index?id=' + encodeURIComponent(this.model!.resume()) })
  },
  about() {
    wx.navigateTo({ url: '/basic/about/index' })
  },
})
