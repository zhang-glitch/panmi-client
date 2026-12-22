import { preview } from '../../config'
import { initial, accountModel } from './model'
import type { Input } from '../state'
Page({
  data: { ...initial, canScan: !!preview },
  model: undefined as ReturnType<typeof accountModel> | undefined,
  // 切换标签仍在同一小程序内，真正退到后台才清除资料。
  background: undefined as (() => void) | undefined,
  hidden: false,
  pendingScan: '',
  onLoad() {
    this.model = accountModel((value) => this.setData(value))
    this.background = () => this.model!.hide()
    wx.onAppHide(this.background)
  },
  onShow() {
    this.hidden = false
    const shown = this.model!.show()
    // 部分设备先回调扫码结果，再恢复页面。等页面可见后再打开确认页。
    if (this.pendingScan) {
      this.visit(this.pendingScan)
      this.pendingScan = ''
    }
    return shown
  },
  retry() {
    return this.model!.read()
  },
  onHide() {
    this.hidden = true
    this.model!.hide(true)
  },
  onUnload() {
    this.hidden = true
    this.pendingScan = ''
    wx.offAppHide(this.background!)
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
  visit(url: string) {
    wx.navigateTo({
      url,
      fail: () => {
        wx.showToast({ title: '页面打开失败，请重试', icon: 'none' })
      },
    })
  },
  dynamicKey() {
    if (this.data.allowKey && !this.data.busy) this.visit('/basic/dynamic/index')
  },
  scan() {
    // 开发者工具预览包直接识别同一小程序的登录码。仅接受固定页面和场景号。
    // 相机和扫码确认页可能分别触发一次隐藏、显示。
    wx.scanCode({
      onlyFromCamera: true,
      success: ({ path }) => {
        const match = /^\/?pages\/scan\/index\?scene=([a-f0-9]{32})$/.exec(path ?? '')
        if (!match) return wx.showToast({ title: '请扫描盘觅网页登录码', icon: 'none' })
        const url = '/pages/scan/index?scene=' + match[1]
        if (this.hidden) this.pendingScan = url
        else this.visit(url)
      },
    })
  },
  about() {
    this.visit('/basic/about/index')
  },
})
