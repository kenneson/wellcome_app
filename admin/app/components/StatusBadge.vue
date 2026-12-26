<template>
  <span class="inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold" :class="tones[tone]">
    <slot />
  </span>
</template>

<script setup lang="ts">
export type BadgeTone = 'waiting' | 'done' | 'failed' | 'progress' | 'neutral';

const tones: Record<BadgeTone, string> = {
  waiting: 'bg-orange-soft text-orange-darker',
  done: 'bg-green-soft text-green',
  failed: 'bg-danger-soft text-danger',
  progress: 'bg-blue-soft text-blue',
  neutral: 'bg-track text-ink-soft',
};

defineProps<{ tone: BadgeTone }>();
</script>
