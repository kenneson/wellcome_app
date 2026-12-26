import { hostResponseDeadline } from '../HostResponsePolicy';

describe('hostResponseDeadline', () => {
    it.each([
        ['48 hours when the event is far away', '2027-01-01T12:00:00Z', '2027-01-20T20:00:00Z', '2027-01-03T12:00:00Z'],
        ['24 hours before a near event', '2027-01-01T12:00:00Z', '2027-01-03T12:00:00Z', '2027-01-02T12:00:00Z'],
        ['at least 12 hours for a late payment', '2027-01-01T12:00:00Z', '2027-01-02T13:00:00Z', '2027-01-02T00:00:00Z'],
        ['never after the event starts', '2027-01-01T12:00:00Z', '2027-01-01T15:00:00Z', '2027-01-01T15:00:00Z'],
    ])('gives %s', (_name, paid, event, expected) => {
        expect(hostResponseDeadline(paid, event).toISOString()).toBe(new Date(expected).toISOString());
    });
});
