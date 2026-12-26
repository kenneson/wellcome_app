import { prisma } from '../../database/prismaClient';
import { PrismaUserRepository } from '../PrismaUserRepository';
jest.mock('../../database/prismaClient', () => ({ prisma: { user: { findUnique: jest.fn() } } }));

// A full row, as if the query asked for everything: the mapping must hold on its own.
const host = {
    id: 'host-1', fullName: 'Host', avatarUrl: 'a.jpg', email: 'host@example.com', phoneNumber: '48999990000',
    pixKey: 'secret-pix', walletBalance: 500, kycDocumentUrl: 'host/doc.jpg', kycSelfieUrl: 'host/selfie.jpg',
    expoPushToken: 'ExponentPushToken[x]', role: 'USER',
};
const booking = (status: string, paymentStatus?: string, price = 100) => ({
    id: 'b', eventId: 'e', userId: 'guest-1', status, payment: paymentStatus ? { status: paymentStatus } : null,
    event: { id: 'e', title: 'Jantar', price, location: 'Rua Exata, 123', city: 'Curitiba', state: 'PR', hostId: 'host-1', host },
});
const load = async (row: any) => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'guest-1', fullName: 'Guest', bookings: [row] });
    return (await new PrismaUserRepository().findById('guest-1'))!.bookings![0].event as any;
};

describe('host privacy in the guest profile', () => {
    beforeEach(() => jest.clearAllMocks());
    it("returns only the host's public fields", async () => {
        const event = await load(booking('APPROVED', 'CONFIRMED'));
        expect(event.host).toEqual({ id: 'host-1', fullName: 'Host', avatarUrl: 'a.jpg' });
    });
    it('does not even read the private host columns', async () => {
        await load(booking('PENDING'));
        const query = (prisma.user.findUnique as jest.Mock).mock.calls[0][0];
        expect(query.include.bookings.include.event.include.host).toEqual({ select: { id: true, fullName: true, avatarUrl: true } });
    });
    it.each([
        ['PENDING', 'CONFIRMED'], ['PENDING', undefined], ['WAITLIST', undefined], ['REJECTED', 'CONFIRMED'],
        ['APPROVED', undefined], ['APPROVED', 'REFUNDED'],
    ])('hides the address for %s with payment %s', async (status, payment) => {
        expect((await load(booking(status, payment))).location).toBe('Curitiba - PR');
    });
    it('shows the address once confirmed, or approved in a free event', async () => {
        expect((await load(booking('APPROVED', 'CONFIRMED'))).location).toBe('Rua Exata, 123');
        expect((await load(booking('APPROVED', undefined, 0))).location).toBe('Rua Exata, 123');
    });
});
