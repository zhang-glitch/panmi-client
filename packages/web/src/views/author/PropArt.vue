<script setup lang="ts">
defineProps<{ kind: 'work' | 'notes' | 'contact' }>()
</script>
<template>
  <svg viewBox="0 0 160 132" fill="none" aria-hidden="true" focusable="false">
    <template v-if="kind === 'work'">
      <defs>
        <linearGradient id="key-side" x2=".2" y2="1">
          <stop stop-color="#ffebad" />
          <stop offset=".47" stop-color="#ff9214" />
          <stop offset="1" stop-color="#cf5202" />
        </linearGradient>
        <linearGradient id="key-top" x2=".9" y2="1">
          <stop stop-color="#ffb844" />
          <stop offset="1" stop-color="#ff7900" />
        </linearGradient>
      </defs>
      <g transform="rotate(-11 80 66)">
        <path
          fill="url(#key-side)"
          d="M32 31Q34 24 47 23H117Q129 23 131 33L148 92Q152 108 136 111L27 113Q8 112 12 96Z"
        />
        <path
          d="M32 32Q34 24 45 24H117Q128 24 131 34L136 60Q138 71 125 72L38 74Q24 73 26 61Z"
          fill="url(#key-top)"
          stroke="#ffe5b6"
          stroke-width="2"
        />
        <path
          d="m60 41-15 9 14 7m25-21-9 25m25-21 15 8-15 8"
          stroke="white"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="5"
        />
      </g>
    </template>
    <template v-else-if="kind === 'notes'">
      <defs>
        <linearGradient id="paper-page">
          <stop stop-color="#dfb68c" />
          <stop offset=".22" stop-color="#fff7e4" />
          <stop offset=".79" stop-color="#fff1d2" />
          <stop offset="1" stop-color="#cfa073" />
        </linearGradient>
      </defs>
      <g transform="rotate(-16 80 66) skewX(10) scale(.88 1)">
        <path
          d="M4 40Q45 26 77 44Q111 23 153 37L158 109Q118 98 82 117Q42 100 4 114Z"
          fill="#74341c"
          stroke="#bb6730"
          stroke-width="4"
          stroke-linejoin="round"
        />
        <path d="M6 32Q45 18 77 36Q112 15 151 28L155 104Q120 93 82 112Q44 95 7 109Z" fill="#ddba95" />
        <path
          d="M5 22Q45 10 78 30Q112 7 150 21L154 94Q120 83 82 105Q44 86 6 100Z"
          fill="url(#paper-page)"
        />
        <path d="M78 30Q112 7 150 21L154 94Q120 83 82 105Z" fill="url(#paper-page)" />
        <path d="M89 24Q95 19 99 19L104 116 98 111 93 119Z" fill="#ff8400" />
      </g>
    </template>
    <template v-else>
      <defs>
        <linearGradient id="fold" x2=".3" y2=".9">
          <stop stop-color="#e4ebff" />
          <stop offset="1" stop-color="#657ee1" />
        </linearGradient>
      </defs>
      <path fill="#3947ad" d="m57 76 6 46 84-109Z" />
      <path fill="#9fb4ff" d="M63 122 76 88l71-75Z" />
      <path fill="url(#fold)" d="M4 51 149 10 57 77Z" />
      <path fill="url(#fold)" stroke="#c1d2ff" d="M75 88 149 10l-41 103Z" />
    </template>
  </svg>
</template>
