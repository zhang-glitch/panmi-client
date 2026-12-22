import { aboutModel, initial } from './model'
import { copy } from '../state'
Page({
  data: initial,
  model: undefined as ReturnType<typeof aboutModel> | undefined,
  onLoad() {
    this.model = aboutModel((value) => this.setData(value))
    return this.retry()
  },
  retry() {
    if (this.data.error) this.setData({ error: '' })
    return this.model!.read()
  },
  onUnload() {
    this.model!.hide()
  },
  copy() {
    copy(this.data.target)
  },
})
