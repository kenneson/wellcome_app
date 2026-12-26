<template>
  <div class="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[calc(1rem+env(safe-area-inset-top))]" aria-live="polite">
    <div
      v-if="toast"
      class="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-surface p-4 shadow-card"
      :class="toast.tone === 'error' ? 'border-danger-line' : 'border-line'"
    >
      <AppIcon :name="toast.tone === 'error' ? 'alert' : 'check'" class="h-6 w-6 shrink-0" :class="toast.tone === 'error' ? 'text-danger' : 'text-green'" />
      <p class="flex-1 font-medium">{{ toast.message }}</p>
      <button type="button" class="-m-2 p-2 text-muted" aria-label="Fechar aviso" @click="dismiss">
        <AppIcon name="close" class="h-6 w-6" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const { toast, dismiss } = useToast();
</script>
