import { scanFlow } from '../../scan/flow'
import { apiBase, local } from '../../config'
import * as api from '../../api/scan'
Page({
  data: { heading: '', hint: '', actionable: false, busy: false },
  flow: undefined as ReturnType<typeof scanFlow> | undefined,
  onLoad(options: { scene?: string }) {
    // 兼容开发者工具保留的旧扫码启动路径。没有场景号时直接进入搜索。
    if (!options.scene) wx.switchTab({ url: '/basic/search/index' })
    this.flow = scanFlow(options.scene, !!apiBase && !local, api, (data) => this.setData(data))
  },
  confirm() {
    return this.flow!.decide('confirm')
  },
  cancel() {
    return this.flow!.decide('cancel')
  },
  onUnload() {
    this.flow!.dispose()
  },
})
