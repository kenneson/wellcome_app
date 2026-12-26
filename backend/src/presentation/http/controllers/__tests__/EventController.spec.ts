import { EventController } from '../EventController';
import { getOptionalAuthenticatedUserContext, UnauthorizedRequestError } from '../../helpers/auth';

jest.mock('../../helpers/auth', () => ({
    getAuthenticatedUserId: jest.fn(),
    getOptionalAuthenticatedUserContext: jest.fn(),
    UnauthorizedRequestError: class UnauthorizedRequestError extends Error {},
}));

describe('EventController location privacy', () => {
    const controller = new EventController({} as any, {} as any, {} as any, {} as any);
    const event = {
        id: 'event-1',
        hostId: 'host-1',
        title: 'Jantar',
        price: 80,
        location: 'Rua Privada, 100',
        city: 'Curitiba',
        state: 'PR',
        latitude: -25.4,
        longitude: -49.2,
        bookings: [{ userId: 'guest-1', status: 'APPROVED', paymentStatus: 'PENDING' }],
    };

    it('hides the exact address of a paid event until payment is confirmed', () => {
        expect(controller.serializeEvent(event, 'guest-1')).toEqual(expect.objectContaining({
            location: 'Curitiba - PR',
            latitude: null,
            longitude: null,
        }));
    });

    it('reveals the address after confirmed payment', () => {
        const paidEvent = {
            ...event,
            bookings: [{ userId: 'guest-1', status: 'APPROVED', paymentStatus: 'CONFIRMED' }],
        };
        expect(controller.serializeEvent(paidEvent, 'guest-1')).toEqual(expect.objectContaining({
            location: 'Rua Privada, 100',
            latitude: -25.4,
            longitude: -49.2,
        }));
    });

    it('returns the payment status to the authenticated participant', () => {
        const paidEvent = {
            ...event,
            bookings: [{
                id: 'booking-1',
                userId: 'guest-1',
                status: 'APPROVED',
                paymentStatus: 'CONFIRMED',
            }],
        };

        expect(controller.serializeEvent(paidEvent, 'guest-1').bookings).toEqual([
            expect.objectContaining({
                id: 'booking-1',
                paymentStatus: 'CONFIRMED',
            }),
        ]);
    });

    it('shows registration summaries only to the event host', () => {
        const eventWithRegistrations = {
            ...event,
            bookings: [
                { userId: 'guest-1', status: 'PENDING' },
                { userId: 'guest-2', status: 'APPROVED', paymentStatus: 'PENDING' },
                { userId: 'guest-3', status: 'APPROVED', paymentStatus: 'CONFIRMED' },
            ],
        };

        expect(controller.serializeEvent(eventWithRegistrations, 'host-1')).toEqual(expect.objectContaining({
            pendingRegistrationCount: 2,
            confirmedRegistrationCount: 1,
        }));

        const guestView = controller.serializeEvent(eventWithRegistrations, 'guest-1');
        expect(guestView.pendingRegistrationCount).toBeUndefined();
        expect(guestView.confirmedRegistrationCount).toBeUndefined();
    });
});

describe('EventController feed and blocks', () => {
    const viewer = getOptionalAuthenticatedUserContext as jest.Mock;
    const events = [{ id: 'e1', hostId: 'blocked-host', price: 0 }, { id: 'e2', hostId: 'host-2', price: 0 }];
    const blocks = { listIdsBlockedEitherWay: jest.fn().mockResolvedValue(['blocked-host']) };
    const controller = new EventController({} as any, { execute: async () => events } as any, {} as any, {} as any, blocks);
    const list = async () => {
        const reply = { send: jest.fn((body: any) => body), code: jest.fn().mockReturnThis() };
        await controller.list({ query: {}, log: { error: jest.fn() } } as any, reply as any);
        return reply.send.mock.calls[0][0].map((event: any) => event.id);
    };

    it('hides hosts blocked in either direction from the signed-in viewer', async () => {
        viewer.mockResolvedValue({ userId: 'guest-1', role: 'USER' });
        expect(await list()).toEqual(['e2']);
        expect(blocks.listIdsBlockedEitherWay).toHaveBeenCalledWith('guest-1');
    });

    it('keeps the feed public for visitors and expired sessions', async () => {
        viewer.mockResolvedValue(null);
        expect(await list()).toEqual(['e1', 'e2']);
        viewer.mockRejectedValue(new UnauthorizedRequestError());
        expect(await list()).toEqual(['e1', 'e2']);
    });
});
