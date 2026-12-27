import { hasEventStarted, isEventRegistrationClosed } from '../eventAvailability';

describe('event availability', () => {
    const now = new Date('2026-12-27T12:00:00-03:00');

    it('tells a past event from one that is still to come', () => {
        expect(hasEventStarted({ event_date: '2026-07-21T19:00:00-03:00' }, now)).toBe(true);
        expect(hasEventStarted({ event_date: '2027-01-10T19:00:00-03:00' }, now)).toBe(false);
    });

    it('keeps an upcoming event open for the host after registrations close', () => {
        const event = { event_date: '2026-12-30T19:00:00-03:00', reservation_deadline: '2026-12-25T00:00:00-03:00' };
        expect(isEventRegistrationClosed(event, now)).toBe(true);
        expect(hasEventStarted(event, now)).toBe(false);
    });

    it('does not treat an event without a date as started', () => {
        expect(hasEventStarted({ event_date: null }, now)).toBe(false);
    });
});
