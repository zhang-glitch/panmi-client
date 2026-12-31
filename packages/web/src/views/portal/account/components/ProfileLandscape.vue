<template>
  <svg
    class="profile-landscape"
    viewBox="0 0 320 120"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="profile-sky" x2="0" y2="1">
        <stop stop-color="var(--sky-top)" />
        <stop offset="1" stop-color="var(--sky-base)" />
      </linearGradient>
      <linearGradient id="profile-ridge" x2="1" y2=".35">
        <stop stop-color="#3983ce" />
        <stop offset="1" stop-color="#44cdc0" />
      </linearGradient>
    </defs>
    <path fill="url(#profile-sky)" d="M0 0H320V120H0Z" />
    <circle cx="238" cy="50" r="33" fill="#fff" opacity=".14" />
    <circle cx="238" cy="50" r="23" fill="#fffde9" opacity=".9" />
    <path
      fill="#fff"
      opacity=".44"
      d="M19 41h58q-8-6-19-5-14-16-26 0-10 0-13 5M154 29h35q-5-4-12-4-8-8-15 0-6 0-8 4"
    />
    <path
      fill="#679bdc"
      opacity=".43"
      d="M0 80 58 53 77 58 104 46 148 70 187 61 203 68 238 55 273 74 320 42V120H0Z"
    />
    <path
      fill="url(#profile-ridge)"
      opacity=".62"
      d="M0 57Q40 60 76 77T174 87Q233 79 263 65T320 52V120H0Z"
    />
    <path fill="#295d9e" opacity=".52" d="M0 120V72Q41 76 88 93T197 104Q237 101 268 88T320 74V120Z" />
    <path fill="#144982" opacity=".56" d="M0 120V94Q42 96 75 106T191 116Q269 113 320 90V120Z" />
    <path
      fill="none"
      class="birds"
      stroke="#215681"
      stroke-width="1.65"
      stroke-linecap="round"
      d="M122 30q6 0 9 5 1-4 8-6m8 12q4 0 6 4 2-4 6-4"
    />
  </svg>
</template>

<style scoped>
.profile-landscape {
  --sky-top: light-dark(#91d4fc, #203e73);
  --sky-base: light-dark(#edfff3, #5084a9);
  position: absolute;
  inset: 0 0 auto;
  width: 100%;
  height: 100px;
  border-radius: var(--radius) var(--radius) 0 0;
  pointer-events: none;
}
@media (max-width: 980px) {
  .profile-landscape {
    width: min(58%, 260px);
    height: 100%;
    left: auto;
    border-radius: 0 var(--radius) 0 0;
    mask-image: linear-gradient(to right, transparent 18%, black 69%);
  }
}
@media (max-width: 720px) {
  .birds {
    transform: translate(38px, -8px);
  }
}
</style>
