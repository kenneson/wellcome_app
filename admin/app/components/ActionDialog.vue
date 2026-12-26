<template>
  <dialog
    ref="dialog"
    aria-labelledby="action-dialog-title"
    class="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-sheet bg-surface p-0 text-ink backdrop:bg-ink/60 sm:m-auto sm:max-w-md sm:rounded-sheet"
    @cancel.prevent="close(null)"
    @click.self="close(null)"
  >
    <form v-if="options" class="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6" @submit.prevent="submit">
      <h2 id="action-dialog-title" class="text-xl font-bold">{{ options.title }}</h2>
      <p class="mt-2 text-ink-soft">{{ options.message }}</p>

      <div v-if="options.reasonLabel" class="mt-5">
        <label for="action-dialog-reason" class="mb-2 block font-semibold">{{ options.reasonLabel }}</label>
        <textarea
          id="action-dialog-reason"
          v-model="reason"
          rows="3"
          maxlength="300"
          class="field resize-none"
          :aria-invalid="Boolean(reasonError)"
          aria-describedby="action-dialog-reason-error"
        />
        <p id="action-dialog-reason-error" class="mt-1 text-sm font-medium text-danger">{{ reasonError }}</p>
      </div>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
        <button type="submit" class="btn flex-1" :class="options.danger ? 'btn-danger-solid' : 'btn-primary'">{{ options.confirmLabel }}</button>
        <button type="button" class="btn btn-secondary flex-1" @click="close(null)">Voltar</button>
      </div>
    </form>
  </dialog>
</template>

<script setup lang="ts">
const { options, close } = useActionDialog();
const dialog = ref<HTMLDialogElement | null>(null);
const reason = ref('');
const reasonError = ref('');

watch(options, async (value) => {
  reason.value = '';
  reasonError.value = '';
  await nextTick();
  if (value && !dialog.value?.open) dialog.value?.showModal();
  if (!value) dialog.value?.close();
});

function submit() {
  const text = reason.value.trim();
  if (options.value?.reasonLabel && text.length < 3) {
    reasonError.value = 'Escreva um motivo com pelo menos 3 letras.';
    return;
  }
  close(text);
}

// Leaving the screen must not leave a question open for something that is no longer visible.
onBeforeUnmount(() => close(null));
</script>
