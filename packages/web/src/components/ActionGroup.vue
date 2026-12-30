<template>
  <div class="action-group"><slot /></div>
</template>
<style scoped>
.action-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--action-gap);
}
</style>
