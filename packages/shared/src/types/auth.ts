export interface ScanDecision {
  scene: string
  code: string
  action: 'confirm' | 'cancel'
}
export interface LoginScene {
  scene: string
  qrUrl: string
  expiresAt: string
  pollAfterMs: number
}
export interface LoginState {
  status: 'waiting' | 'confirmed' | 'expired' | 'cancelled'
}
