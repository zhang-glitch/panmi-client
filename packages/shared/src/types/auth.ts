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
export interface MiniSession {
  user: { id: string; nickname: string; avatar?: string; role: string; status: string; balance: number }
  sessionToken: string
  expiresAt: string
}
