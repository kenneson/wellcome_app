import { JoinEventUseCase, RegistrationUnavailableError } from '../JoinEventUseCase';

function setup(existing: object[] = []) {
    const registrations = {
        findByUserId: jest.fn().mockResolvedValue(existing),
        deleteByEventAndUser: jest.fn(),
        create: jest.fn(async (data: object) => ({ id: 'booking-1', ...data })),
    };
    const events = {
        findById: jest.fn().mockResolvedValue({
            id: 'event-1', hostId: 'host-1', price: 0, accessType: 'OPEN', maxGuests: 5, bookings: [],
            eventDate: new Date(Date.now() + 86_400_000), reservationDeadline: null,
        }),
    };
    const blocks = { isBlockedEitherWay: jest.fn().mockResolvedValue(true) };
    const useCase = new JoinEventUseCase(registrations as any, events as any, { execute: jest.fn() } as any, undefined, blocks);
    return { registrations, blocks, join: () => useCase.execute({ eventId: 'event-1', userId: 'guest-1' }) };
}

describe('JoinEventUseCase with a block between guest and host', () => {
    it('refuses a new registration without saying why', async () => {
        const { registrations, blocks, join } = setup();
        await expect(join()).rejects.toBeInstanceOf(RegistrationUnavailableError);
        await expect(join()).rejects.toThrow(/^(?!.*bloque).*$/i);
        expect(blocks.isBlockedEitherWay).toHaveBeenCalledWith('guest-1', 'host-1');
        expect(registrations.create).not.toHaveBeenCalled();
    });

    it('refuses to reopen a closed registration and keeps its record', async () => {
        const { registrations, join } = setup([{ id: 'old', eventId: 'event-1', status: 'CANCELLED' }]);
        await expect(join()).rejects.toBeInstanceOf(RegistrationUnavailableError);
        expect(registrations.deleteByEventAndUser).not.toHaveBeenCalled();
    });

    it('still returns a registration that was already active', async () => {
        const active = { id: 'booking-9', eventId: 'event-1', status: 'APPROVED' };
        await expect(setup([active]).join()).resolves.toBe(active);
    });
});
