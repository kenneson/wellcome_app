export interface Toast {
  message: string;
  tone: 'success' | 'error';
}

let timer: ReturnType<typeof setTimeout> | undefined;

export function useToast() {
  const toast = useState<Toast | null>('admin-toast', () => null);

  function show(message: string, tone: Toast['tone']) {
    clearTimeout(timer);
    toast.value = { message, tone };
    timer = setTimeout(() => { toast.value = null; }, tone === 'error' ? 9000 : 5000);
  }

  return {
    toast,
    success: (message: string) => show(message, 'success'),
    failure: (err: unknown) => show(err instanceof Error ? err.message : 'Não foi possível concluir a ação.', 'error'),
    dismiss: () => { toast.value = null; },
  };
}
