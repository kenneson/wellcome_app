const HOUR_MS = 60 * 60 * 1000;

/** Time the host has to answer a paid registration before it is refunded in full. */
export const HOST_RESPONSE_HOURS = 48;
/** The guest must know the outcome at least this long before the event. */
export const DECISION_BEFORE_EVENT_HOURS = 24;
/** Late payments still give the host this long, never past the start of the event. */
export const MIN_HOST_RESPONSE_HOURS = 12;

export function hostResponseDeadline(paidSince: Date | string, eventDate: Date | string): Date {
    const paid = new Date(paidSince).getTime();
    const start = new Date(eventDate).getTime();
    if (Number.isNaN(paid) || Number.isNaN(start)) throw new Error('Invalid date');
    const regular = Math.min(paid + HOST_RESPONSE_HOURS * HOUR_MS, start - DECISION_BEFORE_EVENT_HOURS * HOUR_MS);
    const minimum = Math.min(paid + MIN_HOST_RESPONSE_HOURS * HOUR_MS, start);
    return new Date(Math.max(regular, minimum));
}
