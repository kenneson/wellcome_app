const HOUR_MS = 60 * 60 * 1000;

/** Reading a ticket consumes it, so it only works around the event. */
export const CHECK_IN_OPENS_HOURS_BEFORE = 6;
export const CHECK_IN_CLOSES_HOURS_AFTER = 12;

export function checkInWindowError(
    event: { eventDate: Date | string; endTime?: Date | string | null; cancelledAt?: Date | string | null },
    now = new Date(),
): string | null {
    if (event.cancelledAt) return 'Este evento foi cancelado.';
    const start = new Date(event.eventDate).getTime();
    const end = Math.max(start, event.endTime ? new Date(event.endTime).getTime() : start);
    if (now.getTime() < start - CHECK_IN_OPENS_HOURS_BEFORE * HOUR_MS) {
        return `A leitura de ingressos abre ${CHECK_IN_OPENS_HOURS_BEFORE} horas antes do evento.`;
    }
    if (now.getTime() > end + CHECK_IN_CLOSES_HOURS_AFTER * HOUR_MS) return 'Este evento já terminou.';
    return null;
}
