export type NoticeKind = 'success' | 'error' | 'info';

export interface Notice {
    id: number;
    kind: NoticeKind;
    title: string;
    message?: string;
}

type Listener = (notice: Notice | null) => void;

const listeners = new Set<Listener>();
let current: Notice | null = null;
let nextId = 1;

function publish(notice: Notice | null) {
    current = notice;
    listeners.forEach((listener) => listener(notice));
}

function show(kind: NoticeKind, title: string, message?: string) {
    publish({ id: nextId++, kind, title, message: message?.trim() || undefined });
}

/**
 * Short messages at the top of the screen that do not stop the person.
 * Use `Alert.alert` only to confirm something that can't be undone or that moves money,
 * and show a mistake in a form next to the field itself.
 */
export const notify = {
    success: (title: string, message?: string) => show('success', title, message),
    error: (title: string, message?: string) => show('error', title, message),
    info: (title: string, message?: string) => show('info', title, message),
    dismiss: () => publish(null),
};

export const getNotice = () => current;

export function subscribeToNotices(listener: Listener): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** Long messages stay longer, so there is time to read them. */
export function noticeDuration({ kind, title, message }: Pick<Notice, 'kind' | 'title' | 'message'>): number {
    const reading = (title.length + (message?.length ?? 0)) * 60;
    return Math.min(10_000, Math.max(kind === 'error' ? 5_000 : 3_500, reading));
}
