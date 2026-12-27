<script setup lang="ts">
import { useId } from 'vue'
import ConfigHelp from '../ConfigHelp.vue'
import type { guides } from '../guides'
defineProps<{ topic: keyof typeof guides; label: string; term?: string; required?: boolean }>()
const id = useId()
</script>
<template>
  <div class="guided-field">
    <div class="guided-heading">
      <label :for="id">
        <span :class="{ 'required-label': required }">{{ label }}</span>
      </label>
      <ConfigHelp :topic :term="term || label" />
    </div>
    <slot :id />
  </div>
</template>
