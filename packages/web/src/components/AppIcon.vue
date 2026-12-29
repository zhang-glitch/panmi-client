<script lang="ts">
const paths: Record<string, string> = {
  wave: 'M3 10v4m4.5-8v12M12 3v18m4.5-13v8M21 10v4',
  translate: 'M2 5h12M8 2v3m4 0C11 11 7 15 3 17m1-9c1 3 4 6 7 7m1 6 5-12 5 12m-8-4h6',
  palette:
    'M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-3a2 2 0 0 0-2 3c1 2 0 3-1 3ZM7 10h.4M11 6.5h.4m4 1h.4m1.5 4h.4',
  shield: 'M12 2 3 5v6q0 7 9 11 9-4 9-11V5zM8 12l3 3 5-6',
  code: 'm7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18',
  play: 'M5 3v18l15-9z',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  edit: 'M15 5l4 4M4 20l4-1L21 6l-4-4L4 15zM13 20h8',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  poster: 'M5 3h14v18H5zM5 16l5-5 4 4 2-2 3 3M14.5 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  list: 'M8 6h12M8 12h12M8 18h12M3 6h.5M3 12h.5M3 18h.5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  source: 'M4 20h16V7H4zM8 4h8M8 11h8m-8 4h5',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
  size: 'M3 6c0-5 18-5 18 0s-18 5-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  cloud: 'M6 19a5 5 0 1 1 0-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1-1 9Z',
  admin: 'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-9 0v6',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  scan: 'M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4m2-3h14',
  codes: 'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM14 5v3m0 3v2m0 3v3',
  site: 'M3 4h18v16H3zM3 9h18M9 9v11',
  historyRank: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  github: 'M4 19V9h5v10m0 0V4h6v15m0-8h5v8M2 20h20',
  wechat: 'M18 15a8 7 0 1 0-11 2l-1 4 5-3h1m-3-8h.1M14 10h.1M16 13a4 3 0 1 0 0 6l3 2-1-3a4 3 0 0 0-2-5',
  qrCode: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM15 14v2m5-2v4h-5v3m5 0h1',
  more: 'M5 12h.2m6.7 0h.2m6.7 0h.2',
  feedback: 'M4 4h16v13H9l-5 4V4ZM8 9h8m-8 4h5',
  signout: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  search: 'M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0Z',
  tools:
    'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM14 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1ZM17.5 2l4.5 4.5-4.5 4.5L13 6.5Z',
  points: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 6.5l4.5 5.5-4.5 5.5L7.5 12Z',
  announce: 'M3 9h5l12-5v16L8 15H3zM8 9v6m-4 0 2 6h4l-2-6m12-6a3 3 0 0 1 0 6',
  bell: 'M18.5 10a6.5 6.5 0 0 0-13 0c0 6-3 5-3 7h19c0-2-3-1-3-7ZM10 20q2 3 4 0M12 3V2',
  light:
    'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20m0-16-1.5 1.5m-13 13L4 20',
  dark: 'M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z',
  system: 'M4 3h16q2 0 2 2v11q0 1-2 1H4q-2 0-2-2V5q0-2 2-2ZM8 21h8m-4-4v4',
  close: 'M5 5l14 14M19 5 5 19',
  down: 'm6 9 6 6 6-6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  // 右上角的两条短边会抬高视觉重心，向左下延长箭杆以平衡笔画。
  jump: 'M4 21 19 6M7 6h12v12',
  back: 'M20 12H4m7-7-7 7 7 7',
  retry: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  check: 'm4 12 5 5L20 6',
  heart: 'M12 21C-7 9 6-2 12 6c6-8 19 3 0 15Z',
  file: 'M6 2h8l5 5v13q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM13 2v6h6M8 13h7m-7 4h5',
  hot: 'M12 2c1 6-5 8-4 12q-3-1-2-5c-7 10 5 16 11 11q7-5-1-14 1 4-1 5 1-5-3-9Z',
  info: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 11v5m0-9v.4',
  enter: 'M20 5v10H4l5-5m-5 5 5 5',
  spark: 'M10 3Q11 12 19 13Q11 14 10 23Q9 14 1 13Q9 12 10 3ZM19 1v6m-3-3h6',
  user: 'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  plus: 'M12 4v16M4 12h16',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  copy: 'M9 9h12v12H9ZM4 15H3V3h12v1',
  eye: 'M2 12Q6 4.8 12 4.8T22 12Q18 19.2 12 19.2T2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  eyeOff: 'M3 3l18 18M9 5.3Q16 3 22 12q-1 2-3 3.8M6 7Q3 9 2 12q6 10 15 6M10 10a3 3 0 0 0 4 4',
  trend: 'M2 17l7-7 4 4 8-9m-6 0h6v6',
}
</script>
<script setup lang="ts">
defineProps<{ name: string; size?: number }>()
</script>
<template>
  <svg
    :width="size || 20"
    :height="size || 20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
