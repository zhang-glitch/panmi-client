import { initial, keyModel } from './model'
Page({
  data: initial,
  model: undefined as ReturnType<typeof keyModel> | undefined,
  onLoad() {
    this.model = keyModel((data) => this.setData(data))
  },
  onShow() {
    return this.model!.show()
  },
  onHide() {
    this.model!.hide()
  },
  onUnload() {
    this.model!.dispose()
  },
  copyKey() {
    this.model!.copyKey()
  },
  retry() {
    return this.model!.refresh()
  },
})
