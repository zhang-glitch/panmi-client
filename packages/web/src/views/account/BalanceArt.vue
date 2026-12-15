<template>
  <svg class="balance-art" viewBox="0 0 212 128" aria-hidden="true">
    <defs>
      <g id="balance-coin">
        <ellipse rx="41" ry="15" cy="5" fill="#246c99" />
        <ellipse rx="41" ry="15" fill="#65d5ce" />
        <ellipse rx="34" ry="12" fill="none" stroke="#deffff" stroke-width="2" />
        <path d="M0-8 15 0 0 8-15 0Z" fill="#208593" />
      </g>
    </defs>
    <g transform="translate(62 100)">
      <use href="#balance-coin" />
      <use href="#balance-coin" y="-10" />
      <use href="#balance-coin" y="-20" />
      <use href="#balance-coin" y="-30" />
    </g>
    <g transform="translate(125 63) rotate(28)">
      <ellipse cx="7" rx="37" ry="48" fill="#174e88" />
      <ellipse rx="37" ry="48" fill="#428ad1" />
      <ellipse rx="30" ry="41" fill="none" stroke="#bdeaff" stroke-width="3" />
      <path d="M0-29 19 0 0 29-19 0Z" fill="#acf6f2" />
      <path d="M0-29 19 0 0 29Z" fill="#50c5c9" />
    </g>
    <path
      fill="#259faa"
      d="M52 9Q54 25 69 26Q54 28 52 44Q50 28 35 26Q50 25 52 9ZM184 68Q186 80 197 81Q185 83 184 95Q182 83 171 81Q182 80 184 68Z"
    />
  </svg>
</template>
