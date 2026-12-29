import { scanFlow } from '../../scan/flow'
import { apiBase, local } from '../../config'
import * as api from '../../api/scan'
Page({
  data: { heading: '', hint: '', actionable: false, busy: false },
  flow: undefined as ReturnType<typeof scanFlow> | undefined,
  onLoad(options: { scene?: string }) {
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
