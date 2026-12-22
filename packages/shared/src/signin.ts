// 北京时间零点切换签到日，不依赖设备时区或微信宿主的 Intl 支持。奖励由服务端裁定。
export function nextSigninReset(now = Date.now()) {
  const day = 86_400_000
  const offset = 8 * 3_600_000
  return (Math.floor((now + offset) / day) + 1) * day - offset
}
