import { prisma } from '../../infrastructure/database/prismaClient';

export const KYC_RETENTION_INTERVAL_MS = 24 * 60 * 60 * 1000;
const BATCH = 100;

/** Zero or an invalid value keeps the photos, because deleting them cannot be undone. */
export function kycPhotoRetentionDays(value = process.env.KYC_PHOTO_RETENTION_DAYS): number {
    const days = Number(value);
    return Number.isInteger(days) && days > 0 ? days : 0;
}

export interface KycPhotoStore {
    deleteKycPhotos(userId: string): Promise<void>;
}

/** Removes identity photos some days after the decision. The decision itself stays. */
export class KycPhotoRetentionJob {
    constructor(private photos: KycPhotoStore, private days = kycPhotoRetentionDays()) {}

    async run(now = new Date()): Promise<number> {
        if (!this.days) return 0;
        const reviewedBefore = new Date(now.getTime() - this.days * 24 * 60 * 60 * 1000);
        const due = {
            kycStatus: { in: ['APPROVED' as const, 'REJECTED' as const] },
            kycReviewedAt: { lt: reviewedBefore },
            kycDocumentUrl: { not: null },
        };
        const users = await prisma.user.findMany({
            where: due, select: { id: true }, orderBy: { kycReviewedAt: 'asc' }, take: BATCH,
        });
        let cleared = 0;
        for (const { id } of users) {
            try {
                // Files first: if this fails, the row still points to them and the next run retries.
                await this.photos.deleteKycPhotos(id);
                const { count } = await prisma.user.updateMany({
                    where: { id, ...due },
                    data: { kycDocumentUrl: null, kycSelfieUrl: null },
                });
                cleared += count;
            } catch (error) {
                console.error('KYC photo removal failed', id, error);
            }
        }
        return cleared;
    }
}
