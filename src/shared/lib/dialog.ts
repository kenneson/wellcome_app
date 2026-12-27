export interface DialogButton {
    text: string;
    /** `cancel` closes without doing anything; `destructive` is drawn in red. */
    style?: 'cancel' | 'destructive';
    onPress?: () => unknown;
}

export interface Dialog {
    id: number;
    title: string;
    message: string;
    icon: string;
    buttons: DialogButton[];
}

type Listener = () => void;

const listeners = new Set<Listener>();
let current: Dialog | null = null;
let nextId = 1;

function publish(dialog: Dialog | null) {
    current = dialog;
    listeners.forEach((listener) => listener());
}

/**
 * Asks before something that can't be undone or that moves money, in the app's own design.
 * Use this instead of `Alert.alert`, which shows the phone's standard window.
 */
export function showDialog(title: string, message: string, buttons: DialogButton[], icon = 'alert-circle-outline') {
    publish({ id: nextId++, title, message, buttons, icon });
}

/** Closes first, so the action can open another dialog or screen. A second tap finds nothing to run. */
export function answerDialog(id: number, button?: DialogButton) {
    if (current?.id !== id) return;
    publish(null);
    void button?.onPress?.();
}

export const getDialog = () => current;

export function subscribeToDialogs(listener: Listener): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}
