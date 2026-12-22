import { preview } from '../../config'
import { initial, accountModel } from './model'
import type { Input } from '../state'
Page({
  data: { ...initial, canScan: !!preview },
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
  edit() {
    this.model!.edit()
  },
  chooseAvatar(e: { detail: { avatarUrl: string } }) {
    this.model!.chooseAvatar(e.detail.avatarUrl)
  },
  save(e: { detail: { value: { nickname: string } } }) {
    return this.model!.save(e.detail.value.nickname)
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
  dynamicKey() {
    if (this.data.allowKey && !this.data.busy) wx.navigateTo({ url: '/basic/dynamic/index' })
  },
  scan() {
    // 开发者工具预览包直接识别同一小程序的登录码。仅接受固定页面和场景号。
    wx.scanCode({
      onlyFromCamera: true,
      success({ path }) {
        const match = /^\/?pages\/scan\/index\?scene=([a-f0-9]{32})$/.exec(path ?? '')
        if (!match) return wx.showToast({ title: '请扫描盘觅网页登录码', icon: 'none' })
        wx.navigateTo({ url: '/pages/scan/index?scene=' + match[1] })
      },
    })
  },
  about() {
    wx.navigateTo({ url: '/basic/about/index' })
  },
})
