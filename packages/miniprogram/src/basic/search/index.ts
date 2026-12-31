import { initial, searchModel } from './model'
import type { Input, Tap } from '../state'
Page({
  data: initial,
  model: undefined as ReturnType<typeof searchModel> | undefined,
  onLoad() {
    this.model = searchModel((value) => this.setData(value))
    wx.onNetworkStatusChange(this.model.network)
  },
  onShow() {
    return this.model!.show()
  },
  onHide() {
    this.model!.hide()
  },
  onUnload() {
    wx.offNetworkStatusChange(this.model!.network)
    this.model!.hide(true)
  },
  input(e: Input) {
    this.model!.input(e.detail.value)
  },
  submit() {
    if (!this.data.word.trim()) return wx.showToast({ title: '请输入搜索关键词', icon: 'none' })
    return this.model!.submit(this.data.word)
  },
  clear() {
    return this.model!.submit('')
  },
  hot(e: Tap) {
    return this.model!.submit(e.currentTarget.dataset.value)
  },
  selectDrive(e: Tap) {
    return this.model!.selectDrive(e.currentTarget.dataset.value)
  },
  openChoice(e: Tap) {
    this.model!.openChoice(e.currentTarget.dataset.value)
  },
  pick(e: Tap) {
    return this.model!.pick(e.currentTarget.dataset.value)
  },
  onReachBottom() {
    return this.model!.next()
  },
  retry() {
    return this.model!.retry()
  },
  open() {
    this.model!.open()
  },
  close() {
    this.model!.close()
  },
  reset() {
    this.model!.reset()
  },
  choose(e: Tap & { currentTarget: { dataset: { key: 'types' | 'range' | 'sort' } } }) {
    const { key, value } = e.currentTarget.dataset
    this.model!.choose(key, value)
  },
  apply() {
    return this.model!.apply()
  },
  detail(e: Tap) {
    wx.navigateTo({ url: '/basic/detail/index?id=' + encodeURIComponent(e.currentTarget.dataset.value) })
  },
})
