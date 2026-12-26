jest.mock('../../../infrastructure/database/prismaClient', () => ({
    prisma: { user: { findMany: jest.fn(), updateMany: jest.fn() } },
}));

import { prisma } from '../../../infrastructure/database/prismaClient';
import { KycPhotoRetentionJob, kycPhotoRetentionDays } from '../KycPhotoRetentionJob';

const users = prisma.user as unknown as { findMany: jest.Mock; updateMany: jest.Mock };

describe('KycPhotoRetentionJob', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        users.updateMany.mockResolvedValue({ count: 1 });
    });

    it('deletes nothing unless a valid number of days is set', async () => {
        expect([undefined, '', '0', '-5', 'abc'].map((value) => kycPhotoRetentionDays(value))).toEqual([0, 0, 0, 0, 0]);
        await new KycPhotoRetentionJob({ deleteKycPhotos: jest.fn() }, 0).run();
        expect(users.findMany).not.toHaveBeenCalled();
    });

    it('only looks at decided verifications and keeps the reference when removal fails', async () => {
        jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
        users.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
        const deleteKycPhotos = jest.fn().mockRejectedValueOnce(new Error('storage down')).mockResolvedValueOnce(undefined);

        expect(await new KycPhotoRetentionJob({ deleteKycPhotos }, 90).run(new Date('2027-04-10T00:00:00Z'))).toBe(1);

        expect(users.findMany.mock.calls[0][0].where).toMatchObject({
            kycStatus: { in: ['APPROVED', 'REJECTED'] }, kycReviewedAt: { lt: new Date('2027-01-10T00:00:00Z') },
        });
        expect(users.updateMany).toHaveBeenCalledTimes(1);
        expect(users.updateMany.mock.calls[0][0].where.id).toBe('b');
    });
});
