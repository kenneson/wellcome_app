<template>
  <img v-if="url" :src="url" alt="" class="h-12 w-12 shrink-0 rounded-full object-cover" />
  <span v-else class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-soft text-lg font-bold text-orange-darker">
    {{ (name || '?').charAt(0).toUpperCase() }}
  </span>
</template>

<script setup lang="ts">
defineProps<{ url: string | null; name: string | null }>();
</script>
