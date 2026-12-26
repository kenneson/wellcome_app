export interface ActionDialogOptions {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  /** When set, the administrator has to write a reason with this field label. */
  reasonLabel?: string;
}

let settle: ((value: string | null) => void) | undefined;

/** Asks before an action. Resolves to null when cancelled, otherwise to the reason (or an empty string). */
export function useActionDialog() {
  const options = useState<ActionDialogOptions | null>('admin-dialog', () => null);

  function ask(next: ActionDialogOptions) {
    settle?.(null);
    options.value = next;
    return new Promise<string | null>((resolve) => { settle = resolve; });
  }

  function close(value: string | null) {
    options.value = null;
    settle?.(value);
    settle = undefined;
  }

  return { options, ask, close };
}
