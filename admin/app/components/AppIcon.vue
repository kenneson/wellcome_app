<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path v-for="d in paths[name]" :key="d" :d="d" />
  </svg>
</template>

<script setup lang="ts">
const paths = {
  home: ['M4 10.5 12 4l8 6.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M9.5 20v-6h5v6'],
  wallet: ['M4 7.5V17a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6a3 3 0 0 0-3-3H5.5A1.5 1.5 0 0 1 4 6.5 2.5 2.5 0 0 1 6.5 4H16v4', 'M20 12.5h-3.5a1.5 1.5 0 0 0 0 3H20'],
  identity: ['M12 3.5 19 6v5.5c0 4.3-2.9 7.5-7 9-4.1-1.5-7-4.7-7-9V6z', 'm9 12 2.2 2.2L15.2 10'],
  flag: ['M5.5 21V4', 'M5.5 4.5H18l-2.5 4.2L18 13H5.5'],
  logout: ['M10 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h3', 'M15 8l4 4-4 4', 'M19 12H9.5'],
  chevron: ['m9.5 6 6 6-6 6'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9', 'M19.5 4.5V9H15'],
  check: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'm8.5 12.2 2.4 2.4 4.7-4.9'],
  alert: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M12 7.5v5.5', 'M12 16.3v.1'],
  close: ['m6.5 6.5 11 11', 'm17.5 6.5-11 11'],
  scale: ['M12 4v16', 'M8 20h8', 'M5 7h14', 'M5 7l-2.5 6a2.7 2.7 0 0 0 5 0z', 'M19 7l-2.5 6a2.7 2.7 0 0 0 5 0z'],
};

export type IconName = 'home' | 'wallet' | 'identity' | 'flag' | 'logout' | 'chevron' | 'refresh' | 'check' | 'alert' | 'close' | 'scale';

defineProps<{ name: IconName }>();
</script>
