// 使用固定种子生成装饰图，切换主题只替换 CSS 颜色，星点位置保持稳定。
function randomSource(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function orbitalArt() {
  const rand = randomSource(739)
  let particles = '',
    stars = ''
  for (let i = 0; i < 1500; i++) {
    const a = rand() * Math.PI * 2,
      r = rand(),
      x = 800 + Math.cos(a) * (540 + r * 304),
      y = 400 + Math.sin(a) * (167 + r * 101) - 0.14 * (x - 800)
    particles +=
      '<circle cx="' +
      x.toFixed(1) +
      '" cy="' +
      y.toFixed(1) +
      '" r="' +
      (0.35 + rand() ** 5 * 2.2).toFixed(1) +
      '" opacity="' +
      (0.1 + rand() * 0.7).toFixed(2) +
      '"/>'
  }
  for (let i = 0; i < 162; i++) {
    let x = rand() * 1600,
      y = rand() * 860
    if (Math.abs(x - 800) < 410 && y > 200 && y < 625) continue
    stars +=
      '<use href="#spark" transform="translate(' +
      x.toFixed(0) +
      ' ' +
      y.toFixed(0) +
      ') scale(' +
      (0.07 + rand() ** 8 * 0.86).toFixed(2) +
      ')" opacity="' +
      (0.25 + rand() * 0.75).toFixed(2) +
      '"/>'
  }
  return `<svg class="orbits" viewBox="0 0 1600 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <path id="spark" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z"/>
 <radialGradient id="planet" cx=".27" cy=".2" r=".85"><stop stop-color="#edffff"/><stop offset=".27" stop-color="#9ae6ec"/><stop offset=".68" stop-color="#5093d4"/><stop offset="1" stop-color="#224572"/></radialGradient>
 <linearGradient id="trail"><stop stop-color="#8ccffc"/><stop offset=".45" stop-color="#d9ffff" stop-opacity=".08"/><stop offset=".64" stop-color="#b1bcfa" stop-opacity=".42"/><stop offset="1" stop-color="#a4ede7"/></linearGradient>
 </defs>
 <g fill="var(--stars)">${stars}</g>
 <g fill="url(#trail)">${particles}</g>
 <g fill="none" stroke="url(#trail)" opacity=".72">
 <ellipse cx="800" cy="400" rx="680" ry="227" transform="rotate(-8 800 400)"/>
 <ellipse cx="800" cy="400" rx="793" ry="254" transform="rotate(-8 800 400)"/>
 <ellipse cx="800" cy="400" rx="724" ry="230" transform="rotate(-8 800 400)" stroke-dasharray="3 9"/>
 <ellipse cx="800" cy="400" rx="890" ry="370" transform="rotate(14 800 400)"/>
 </g>
 <g fill="url(#planet)"><circle cx="1312" cy="178" r="14"/><circle cx="194" cy="589" r="6"/><circle cx="466" cy="247" r="5"/><circle cx="1082" cy="570" r="6"/><circle cx="337" cy="639" r="29"/></g>
 </svg>`
}

export const sky = orbitalArt()
