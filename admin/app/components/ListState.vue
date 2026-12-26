<template>
  <div v-if="loading" class="space-y-4" role="status">
    <span class="sr-only">Carregando</span>
    <div v-for="n in 2" :key="n" class="card h-44 animate-pulse bg-line-soft motion-reduce:animate-none" />
  </div>

  <div v-else-if="error" class="card flex flex-col items-center gap-4 px-6 py-10 text-center" role="alert">
    <AppIcon name="alert" class="h-10 w-10 text-danger" />
    <p class="text-ink-soft">{{ error }}</p>
    <button type="button" class="btn btn-primary" @click="$emit('retry')">Tentar de novo</button>
  </div>

  <div v-else-if="empty" class="card flex flex-col items-center gap-3 px-6 py-12 text-center">
    <AppIcon name="check" class="h-10 w-10 text-green" />
    <p class="font-semibold">{{ empty }}</p>
  </div>

  <slot v-else />
</template>

<script setup lang="ts">
defineProps<{ loading: boolean; error: string; empty?: string }>();
defineEmits<{ retry: [] }>();
</script>
