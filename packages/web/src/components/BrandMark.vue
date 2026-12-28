<script setup lang="ts">
import { useId } from 'vue'
const enamel = useId()
const sea = useId()
</script>
<template>
  <svg viewBox="0 0 60 64" class="mark" aria-hidden="true">
    <defs>
      <linearGradient :id="enamel" x2=".9" y2=".65">
        <stop stop-color="#3b91d2" />
        <stop offset="1" stop-color="#215499" />
      </linearGradient>
      <linearGradient :id="sea" x1="0" y1="0" x2=".6" y2="1">
        <stop stop-color="#65ded0" />
        <stop offset="1" stop-color="#26acaa" />
      </linearGradient>
    </defs>
    <path
      :fill="`url(#${enamel})`"
      fill-rule="evenodd"
      d="M6 59V25A23 23 0 1 1 29 48H19V52Q19 58 6 62ZM29 12a13 13 0 1 0 0 26a13 13 0 1 0 0-26Z"
    />
    <path :fill="`url(#${sea})`" d="M6 49V25C6 6 30-7 46 9C29-1 15 13 16 26Q16 31 20 35Z" />
    <path
      class="lens-spark"
      fill="currentColor"
      opacity="0"
      d="M29 13Q30 24 40 25Q30 26 29 37Q28 26 18 25Q28 24 29 13Z"
    />
    <g class="lens-handle">
      <path d="m39 35 13 13" stroke="var(--surface)" stroke-width="13" stroke-linecap="round" />
      <path d="m39 35 13 13" :stroke="`url(#${sea})`" stroke-width="8" stroke-linecap="round" />
    </g>
  </svg>
</template>
