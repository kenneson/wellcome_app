import { prisma } from '../../database/prismaClient';
import { PrismaEventRegistrationRepository } from '../PrismaEventRegistrationRepository';
jest.mock('../../database/prismaClient', () => ({ prisma: { $transaction: jest.fn(), booking: { findMany: jest.fn() } } }));

const HOUR = 3_600_000;
const now = new Date('2027-01-10T12:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);
const row = (id: string, heldHours: number, eventHours: number) => ({
    id, capacityHeldAt: at(heldHours), event: { eventDate: at(eventHours) },
    payment: { paidAt: at(heldHours - 24), createdAt: at(heldHours) },
});

describe('paid registrations without host response', () => {
    const tx = { $queryRaw: jest.fn(), booking: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() } };
    const repository = new PrismaEventRegistrationRepository();
    beforeEach(() => {
        jest.resetAllMocks();
        (prisma.$transaction as jest.Mock).mockImplementation(async (fn) => fn(tx));
        tx.booking.findUnique.mockResolvedValue({ eventId: 'event-1' });
    });

    it('lists overdue ones, including events that already happened', async () => {
        (prisma.booking.findMany as jest.Mock).mockResolvedValue([
            row('past-event', -100, -5), row('48h', -48, 200), row('recent', -30, 200),
        ]);
        await expect(repository.listOverduePaidPending(now)).resolves.toEqual(['past-event', '48h']);
    });
    it('expires under the event lock, so the refund worker picks it up', async () => {
        tx.booking.findFirst.mockResolvedValue({
            ...row('b1', -100, -5), guest: { id: 'g', expoPushToken: null },
            event: { eventDate: at(-5), title: 'Jantar', host: { id: 'h', expoPushToken: null } },
        });
        await expect(repository.expireUnanswered('b1', now)).resolves.toMatchObject({ eventId: 'event-1', guest: { id: 'g' }, host: { id: 'h' } });
        expect(tx.booking.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'EXPIRED' }) }));
        expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(tx.booking.findFirst.mock.invocationCallOrder[0]);
    });
    it('does nothing when the host answered first', async () => {
        tx.booking.findFirst.mockResolvedValue(null);
        await expect(repository.expireUnanswered('b1', now)).resolves.toBeNull();
        expect(tx.booking.update).not.toHaveBeenCalled();
    });
});
