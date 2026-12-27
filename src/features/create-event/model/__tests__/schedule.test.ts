import { deadlineDays, deadlineDaysBefore, describeDuration, endAt, moveStart, usualStart } from '../schedule';

const start = new Date(2027, 0, 15, 19, 0);

describe('event schedule', () => {
    it('suggests a four-hour event when only the start is known', () => {
        const moved = moveStart({ date: null, endTime: null, registrationDeadline: null }, start);
        expect(moved.endTime).toEqual(new Date(2027, 0, 15, 23, 0));
        expect(moved.registrationDeadline).toBeNull();
    });

    it('keeps the duration and the deadline distance when the day changes', () => {
        const current = { date: start, endTime: new Date(2027, 0, 15, 21, 0), registrationDeadline: deadlineDaysBefore(start, 2) };
        const moved = moveStart(current, new Date(2027, 0, 20, 19, 0));
        expect(moved.endTime).toEqual(new Date(2027, 0, 20, 21, 0));
        expect(deadlineDays(moved.date, moved.registrationDeadline)).toBe(2);
    });

    it('moves an end before the start to the next day', () => {
        const end = endAt(start, 1, 30);
        expect(end).toEqual(new Date(2027, 0, 16, 1, 30));
        expect(describeDuration(start, end)).toBe('Dura 6h 30min e termina no dia seguinte');
    });

    it('reports a custom deadline as null and picks a usual time by event type', () => {
        expect(deadlineDays(start, new Date(2027, 0, 14, 12, 0))).toBeNull();
        expect(usualStart('Brunch')).toEqual([11, 0]);
        expect(usualStart('Jantar')).toEqual([19, 0]);
    });
});
