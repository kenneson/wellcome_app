const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const DEFAULT_DURATION = 4 * HOUR;

/** Start time suggested for each kind of event, so the host adjusts instead of filling in. */
const USUAL_START: Record<string, [number, number]> = {
    'Café da manhã': [9, 0],
    Brunch: [11, 0],
    Almoço: [12, 30],
    Lanche: [16, 0],
    'Pic-nic': [10, 0],
};

export function usualStart(eventType: string): [number, number] {
    return USUAL_START[eventType] ?? [19, 0];
}

type Schedule = { date: Date | null; endTime: Date | null; registrationDeadline: Date | null };

/** Moves the start and keeps both the duration and how long before the event registrations close. */
export function moveStart(current: Schedule, start: Date) {
    const { date, endTime, registrationDeadline } = current;
    const duration = date && endTime && endTime > date ? endTime.getTime() - date.getTime() : DEFAULT_DURATION;
    return {
        date: start,
        endTime: new Date(start.getTime() + duration),
        registrationDeadline: date && registrationDeadline
            ? new Date(start.getTime() - (date.getTime() - registrationDeadline.getTime()))
            : registrationDeadline,
    };
}

/** An end before the start means the event goes past midnight. */
export function endAt(start: Date, hours: number, minutes: number): Date {
    const end = new Date(start);
    end.setHours(hours, minutes, 0, 0);
    if (end <= start) end.setDate(end.getDate() + 1);
    return end;
}

export function deadlineDaysBefore(start: Date, days: number): Date {
    return new Date(start.getTime() - days * DAY);
}

/** Whole days between the deadline and the event, or null when it is a custom moment. */
export function deadlineDays(start: Date | null, deadline: Date | null): number | null {
    if (!start || !deadline) return null;
    const days = (start.getTime() - deadline.getTime()) / DAY;
    return Number.isInteger(days) ? days : null;
}

export function describeDuration(start: Date | null, end: Date | null): string {
    if (!start || !end || end <= start) return '';
    const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
    const length = [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}min`]
        .filter(Boolean)
        .join(' ');
    return end.toDateString() === start.toDateString() ? `Dura ${length}` : `Dura ${length} e termina no dia seguinte`;
}
