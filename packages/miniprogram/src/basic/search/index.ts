import { initial, searchModel } from './model'
import type { Input, Tap } from '../state'
Page({
  data: initial,
  model: undefined as ReturnType<typeof searchModel> | undefined,
  observer: undefined as PageObserver | undefined,
  visible: false,
  onLoad() {
    this.model = searchModel((value) => {
      if (value.loading || value.panel || value.more === false) this.stopWatching()
      this.setData(value, () => this.watchTail())
    })
    wx.onNetworkStatusChange(this.model.network)
  },
  // 短列表未撑满视口时也能续页。进度还没返回新记录时等下一次更新。
  watchTail() {
    const { rows, groups, more, running, matches, loading, panel, error, interrupted } = this.data
    if (
      !this.visible ||
      !rows.length ||
      groups.length ||
      !more ||
      loading ||
      error ||
      panel ||
      interrupted ||
      (running && Number(matches) <= rows.length)
    )
      return this.stopWatching()
    if (this.observer) return
    const observer = wx.createIntersectionObserver(this).relativeToViewport({ bottom: 240 })
    this.observer = observer
    observer.observe('.page-trigger', ({ intersectionRatio }) => {
      if (this.observer === observer && intersectionRatio > 0) this.onReachBottom()
    })
  },
  stopWatching() {
    this.observer?.disconnect()
    this.observer = undefined
  },
  async onShow() {
    this.visible = true
    await this.model!.show()
    this.watchTail()
  },
  onHide() {
    this.visible = false
    this.stopWatching()
    this.model!.hide()
  },
  onUnload() {
    this.visible = false
    this.stopWatching()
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
