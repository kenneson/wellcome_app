<template>
  <div class="flex gap-1 rounded-full bg-track p-1 sm:inline-flex" role="group" aria-label="Filtrar lista">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="min-h-11 flex-1 whitespace-nowrap rounded-full px-2 text-base sm:px-5 font-semibold transition-colors"
      :class="model === option.value ? 'bg-surface text-ink shadow-card' : 'text-ink-soft hover:text-ink'"
      :aria-pressed="model === option.value"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{ options: { value: string; label: string }[] }>();
const model = defineModel<string>({ required: true });
</script>
