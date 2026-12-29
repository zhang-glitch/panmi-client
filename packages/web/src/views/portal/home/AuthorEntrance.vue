<template>
  <RouterLink class="meet-author" to="/about" aria-label="认识盘觅作者">
    <span aria-hidden="true"></span>
    <b>认识我 ↗</b>
  </RouterLink>
</template>
<style scoped>
:global(.home-signature) {
  position: relative;
  width: fit-content;
  margin: auto;
}
.meet-author {
  position: absolute;
  left: calc(100% + 12px);
  bottom: 6%;
  display: block;
  width: clamp(64px, 6vw, 88px);
  aspect-ratio: 1;
  border-radius: 50%;
  isolation: isolate;
}
.meet-author:before {
  content: '';
  position: absolute;
  inset: 15% 6% 0;
  border: 2px solid #fffe;
  border-radius: 50%;
  background: linear-gradient(135deg, #fff8ed, #ffd9a8);
  box-shadow: 0 7px 17px #26518c26;
}
.meet-author span {
  display: block;
  position: absolute;
  inset: 0;
  background: url('../../author/art/wave.webp') 0 0 / 200% 200%;
  clip-path: ellipse(49% 53% at 50% 46%);
}
.meet-author b {
  position: absolute;
  top: -26px;
  left: 44%;
  transform: rotate(5deg);
  font-size: 12px;
  background: #fff;
  color: #18314a;
  white-space: nowrap;
  border-radius: 14px 14px 14px 2px;
  padding: 4px 9px;
  box-shadow: 0 4px 12px #31568b16;
  opacity: 0;
  transition: opacity 0.2s;
}
.meet-author:is(:hover, :focus-visible) b {
  opacity: 1;
}
@media (max-width: 720px) {
  .meet-author {
    width: clamp(44px, 13vw, 60px);
    left: calc(100% + 2px);
    bottom: 55%;
  }
  .meet-author b {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .meet-author span {
    animation:
      wave-hello 4.6s steps(1) infinite,
      bob 4s ease-in-out infinite;
    transition: scale 0.25s;
  }
  .meet-author:hover span {
    animation-duration: 1.65s, 4s;
    scale: 1.09;
  }
  @keyframes bob {
    50% {
      translate: 0 -5px;
    }
  }
  @keyframes wave-hello {
    0%,
    20%,
    50%,
    100% {
      background-position: 0 0;
    }
    8%,
    32% {
      background-position: 100% 0;
    }
    40% {
      background-position: 0 100%;
    }
    78% {
      background-position: 100% 100%;
    }
    85% {
      background-position: 0 0;
    }
  }
}
</style>
