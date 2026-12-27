<template>
  <div class="relative">
    <AppIcon name="search" class="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-muted" />
    <input
      v-model="model"
      type="search"
      enterkeyhint="search"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      maxlength="100"
      class="field appearance-none !rounded-full !pl-12 !pr-12 [&::-webkit-search-cancel-button]:hidden"
      :aria-label="label"
      :placeholder="label"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    />
    <button v-if="model" type="button" class="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-muted" aria-label="Limpar busca" @click="model = ''">
      <AppIcon name="close" class="h-5 w-5" />
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string }>();
const model = defineModel<string>({ required: true });
</script>
