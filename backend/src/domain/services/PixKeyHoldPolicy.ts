/** A stolen unlocked phone must not be enough to swap the key and empty the wallet at once. */
export const PIX_KEY_HOLD_HOURS = 24;

export function pixKeyHoldEndsAt(changedAt: Date | string | null | undefined, now = new Date()): Date | null {
    if (!changedAt) return null;
    const end = new Date(new Date(changedAt).getTime() + PIX_KEY_HOLD_HOURS * 60 * 60 * 1000);
    return end > now ? end : null;
}
