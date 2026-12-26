import { UpdateEventUseCase } from '../UpdateEventUseCase';

const base = {
    id: 'event-1', hostId: 'host-1', price: 0, location: 'Rua A, 1', city: 'Curitiba', state: 'PR',
    latitude: -25, longitude: -49, venueType: 'CONDO', bookings: [],
};
const moved = { location: 'Rua B, 2', city: 'Curitiba', state: 'PR', latitude: -25.1, longitude: -49.1 };

function setup(event: Record<string, unknown> = {}) {
    const repository = {
        findById: jest.fn().mockResolvedValue({ ...base, ...event }),
        update: jest.fn(async (_id: string, data: unknown) => data),
    };
    return { repository, useCase: new UpdateEventUseCase(repository as any, {} as any) };
}

describe('UpdateEventUseCase venue', () => {
    it('asks for permission again when the address or the kind of place changes', async () => {
        const { useCase, repository } = setup();
        const refused = expect.objectContaining({ fieldErrors: { venuePermissionConfirmed: expect.any(String) } });
        await expect(useCase.execute('event-1', 'host-1', moved)).rejects.toEqual(refused);
        await expect(useCase.execute('event-1', 'host-1', { venueType: 'OUTDOOR' })).rejects.toEqual(refused);
        expect(repository.update).not.toHaveBeenCalled();

        await useCase.execute('event-1', 'host-1', { venueType: 'OUTDOOR' }, true);
        expect(repository.update).toHaveBeenCalledWith('event-1', {
            venueType: 'OUTDOOR', venuePermissionConfirmedAt: expect.any(Date),
        });
    });

    it('clears the permission for homes and leaves it alone when the place is the same', async () => {
        const { useCase, repository } = setup();
        await useCase.execute('event-1', 'host-1', { venueType: 'HOME' });
        expect(repository.update).toHaveBeenLastCalledWith('event-1', { venueType: 'HOME', venuePermissionConfirmedAt: null });
        await useCase.execute('event-1', 'host-1', { venueType: 'CONDO', location: base.location, city: 'Curitiba', state: 'PR', latitude: -25, longitude: -49 });
        expect(repository.update.mock.calls[1][1]).not.toHaveProperty('venuePermissionConfirmedAt');
    });

    it('locks the kind of place after a sale, unless it was never informed', async () => {
        const sold = { bookings: [{ paymentStatus: 'CONFIRMED' }] };
        await expect(setup(sold).useCase.execute('event-1', 'host-1', { venueType: 'HOME' }))
            .rejects.toMatchObject({ code: 'EVENT_CONTRACT_LOCKED_AFTER_SALE' });
        await expect(setup({ ...sold, venueType: null }).useCase.execute('event-1', 'host-1', { venueType: 'HOME' }))
            .resolves.toBeDefined();
    });

    it('lets older events change address without a kind of place', async () => {
        await expect(setup({ venueType: null }).useCase.execute('event-1', 'host-1', moved)).resolves.toBeDefined();
    });
});
