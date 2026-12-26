import { EventRegistrationController } from '../EventRegistrationController';

jest.mock('../../helpers/auth', () => ({
    getAuthenticatedUserId: jest.fn().mockResolvedValue('host-1'),
    UnauthorizedRequestError: class UnauthorizedRequestError extends Error {},
}));

const BOOKING = '11111111-1111-4111-8111-111111111111';
const EVENT = '22222222-2222-4222-8222-222222222222';
const HOUR = 60 * 60 * 1000;

describe('ticket check-in', () => {
    const repository = { findById: jest.fn(), checkIn: jest.fn() };
    const controller = new EventRegistrationController({} as any, {} as any, {} as any, {} as any, repository as any);
    const ticket = (startsInHours: number, extra = {}) => ({
        id: BOOKING, eventId: EVENT, status: 'APPROVED', paymentStatus: 'CONFIRMED', checkedInAt: null,
        user: { id: 'g1', fullName: 'Guest', avatarUrl: null },
        event: { id: EVENT, title: 'Jantar', hostId: 'host-1', price: 80, eventDate: new Date(Date.now() + startsInHours * HOUR) },
        ...extra,
    });
    const scan = async (body: object = { bookingId: BOOKING, eventId: EVENT }) => {
        const reply: any = { code: jest.fn(() => reply), send: jest.fn(() => reply) };
        await controller.validateTicket({ body, log: { error: jest.fn() } } as any, reply);
        return { code: reply.code.mock.calls[0]?.[0] ?? 200, body: reply.send.mock.calls[0][0] };
    };

    beforeEach(() => {
        jest.clearAllMocks();
        repository.checkIn.mockResolvedValue(true);
    });

    it('lets a guest in and records it', async () => {
        repository.findById.mockResolvedValue(ticket(1));
        expect(await scan()).toMatchObject({ code: 200, body: { valid: true } });
        expect(repository.checkIn).toHaveBeenCalledWith(BOOKING, 'host-1');
    });

    it('refuses a ticket that was already used', async () => {
        repository.findById.mockResolvedValue(ticket(1, { checkedInAt: new Date() }));
        const result = await scan();
        expect(result).toMatchObject({ code: 409, body: { valid: false } });
        expect(result.body.message).toContain('já utilizado em');
        expect(repository.checkIn).not.toHaveBeenCalled();
    });

    it('lets only one of two simultaneous readings in', async () => {
        repository.findById.mockResolvedValue(ticket(1));
        repository.checkIn.mockResolvedValue(false);
        expect(await scan()).toMatchObject({ code: 409, body: { valid: false } });
    });

    it.each([
        ['too early', ticket(7)],
        ['after the event', ticket(-13)],
        ['with the payment refunded', ticket(1, { paymentStatus: 'REFUNDED' })],
        ['for another event', ticket(1, { eventId: BOOKING })],
    ])('does not consume the ticket %s', async (_name, booking) => {
        repository.findById.mockResolvedValue(booking);
        expect(await scan()).toMatchObject({ code: 400, body: { valid: false } });
        expect(repository.checkIn).not.toHaveBeenCalled();
    });
});
