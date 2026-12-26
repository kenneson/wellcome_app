import { UserRepository } from '../../domain/repositories/UserRepository';
import { User } from '../../domain/entities/User';
import { guestCanSeeExactLocation, publicLocationLabel } from '../../domain/services/EventLocationPolicy';
import { prisma } from '../database/prismaClient';
import { KycStatus, Prisma, RegistrationStatus, WithdrawalStatus } from '@prisma/client';
import { mapUserProfileUpdate } from './mappers/UserProfileUpdateMapper';

export class PrismaUserRepository implements UserRepository {
    async findById(id: string): Promise<User | null> {
        const user = await prisma.user.findUnique({
            where: { id },
            include: {
                events: true,
                bookings: {
                    include: {
                        event: {
                            include: {
                                host: { select: { id: true, fullName: true, avatarUrl: true } }
                            }
                        },
                        payment: { select: { status: true } }
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                }
            }
        });

        if (!user) return null;

        return this.mapToDomain(user);
    }

    async update(id: string, data: Partial<User>): Promise<User> {
        const profileData = mapUserProfileUpdate(data);
        if (data.expoPushToken) {
            // One phone, one account: whoever used it before stops being notified there.
            await prisma.user.updateMany({
                where: { expoPushToken: data.expoPushToken, id: { not: id } },
                data: { expoPushToken: null },
            });
        }
        const user = await prisma.user.upsert({
            where: { id },
            update: profileData,
            create: { id, ...profileData },
            include: {
                events: true,
                bookings: true
            }
        });
        return this.mapToDomain(user);
    }

    private mapToDomain(prismaUser: any): User {
        return {
            id: prismaUser.id,
            fullName: prismaUser.fullName || prismaUser.full_name || null,
            username: prismaUser.username ?? null,
            website: prismaUser.website ?? null,
            avatarUrl: prismaUser.avatarUrl ?? prismaUser.avatar_url ?? null,
            occupation: prismaUser.occupation ?? null,
            bio: prismaUser.bio ?? null,
            lookingFor: prismaUser.lookingFor ?? prismaUser.looking_for ?? null,
            city: prismaUser.city ?? null,
            neighborhood: prismaUser.neighborhood ?? null,
            languages: prismaUser.languages ?? [],
            dietaryRestrictions: prismaUser.dietaryRestrictions ?? prismaUser.dietary_restrictions ?? [],
            phoneNumber: prismaUser.phoneNumber ?? prismaUser.phone_number ?? prismaUser.phone ?? null,
            walletBalance: prismaUser.walletBalance ? Number(prismaUser.walletBalance) : 0,
            pendingWalletBalance: prismaUser.pendingWalletBalance ? Number(prismaUser.pendingWalletBalance) : 0,
            pixKey: prismaUser.pixKey ?? null,
            pixKeyType: prismaUser.pixKeyType ?? null,
            pixKeyChangedAt: prismaUser.pixKeyChangedAt ?? null,
            expoPushToken: prismaUser.expoPushToken ?? null,
            kycStatus: prismaUser.kycStatus ?? null,
            kycDocumentUrl: prismaUser.kycDocumentUrl ?? null,
            kycSelfieUrl: prismaUser.kycSelfieUrl ?? null,
            kycSimilarityScore: prismaUser.kycSimilarityScore ?? null,
            kycSubmittedAt: prismaUser.kycSubmittedAt ?? null,
            kycReviewedAt: prismaUser.kycReviewedAt ?? null,
            kycRejectionReason: prismaUser.kycRejectionReason ?? null,
            events: prismaUser.events ?? [],
            bookings: prismaUser.bookings ? prismaUser.bookings.map((b: any) => ({
                id: b.id,
                eventId: b.eventId,
                userId: b.userId,
                status: b.status,
                reviewedAt: b.reviewedAt,
                reviewedBy: b.reviewedBy,
                rejectionReason: b.rejectionReason,
                paymentDueAt: b.paymentDueAt,
                paymentStatus: b.payment?.status ?? null,
                attendedBefore: b.attendedBefore,
                noShowCount: b.noShowCount,
                event: b.event ? {
                    // Start partial event mapping (recursive if needed, but keep simple for User profile)
                    id: b.event.id,
                    title: b.event.title,
                    eventDate: b.event.eventDate,
                    price: Number(b.event.price ?? 0),
                    // This goes to the guest: no address before confirmation and only the host's public fields.
                    location: guestCanSeeExactLocation(b.event, { status: b.status, paymentStatus: b.payment?.status })
                        ? b.event.location
                        : publicLocationLabel(b.event),
                    coverImageUrl: b.event.coverImageUrl,
                    hostId: b.event.hostId,
                    host: b.event.host ? {
                        id: b.event.host.id,
                        fullName: b.event.host.fullName,
                        avatarUrl: b.event.host.avatarUrl
                    } : undefined
                } : undefined,
                createdAt: b.createdAt,
                updatedAt: b.updatedAt
            })) : [],
            updatedAt: prismaUser.updatedAt ?? prismaUser.updated_at ?? null
        };
    }

    async addWalletBalance(userId: string, amount: number, referenceId?: string): Promise<void> {
        await prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({ where: { id: userId } });
            if (!user) throw new Error('User not found');

            const novoSaldo = Number(user.walletBalance || 0) + amount;

            await tx.user.update({
                where: { id: userId },
                data: { walletBalance: novoSaldo }
            });

            await tx.walletTransaction.create({
                data: {
                    userId,
                    amount,
                    type: amount >= 0 ? 'CREDIT_EVENT_TICKET' : 'DEBIT_WITHDRAWAL',
                    description: amount >= 0 ? 'Pagamento de inscrição' : 'Saque',
                    referenceId
                }
            });
        });
    }

    async getAccountDeletionBlockers(userId: string): Promise<string[]> {
        const now = new Date();

        const [user, futureHostedEvents, activeBookings, pendingWithdrawals] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: { walletBalance: true, pendingWalletBalance: true }
            }),
            prisma.event.count({
                where: {
                    hostId: userId,
                    cancelledAt: null,
                    eventDate: { gte: now }
                }
            }),
            prisma.booking.count({
                where: {
                    userId,
                    status: {
                        in: [RegistrationStatus.PENDING, RegistrationStatus.APPROVED]
                    },
                    event: {
                        cancelledAt: null,
                        eventDate: { gte: now }
                    }
                }
            }),
            prisma.withdrawalRequest.count({
                where: {
                    userId,
                    status: {
                        in: [WithdrawalStatus.PENDING, WithdrawalStatus.PROCESSING]
                    }
                }
            })
        ]);

        if (!user) {
            return ['User not found'];
        }

        const blockers: string[] = [];

        if (Math.abs(Number(user.walletBalance || 0)) >= 0.005) {
            blockers.push('Você ainda tem saldo na carteira. Saque o valor antes de excluir a conta. Se ele for menor que o mínimo de saque, escreva para o suporte.');
        }

        if (Math.abs(Number(user.pendingWalletBalance || 0)) >= 0.005) {
            blockers.push('Você tem valores de eventos que ainda serão liberados. Espere a liberação e saque antes de excluir a conta.');
        }

        if (futureHostedEvents > 0) {
            blockers.push('Você tem eventos futuros como anfitrião. Cancele ou conclua esses eventos antes de excluir a conta.');
        }

        if (activeBookings > 0) {
            blockers.push('Você tem inscrições em eventos futuros. Cancele essas inscrições antes de excluir a conta.');
        }

        if (pendingWithdrawals > 0) {
            blockers.push('Há um saque em andamento. Espere a conclusão antes de excluir a conta.');
        }

        return blockers;
    }

    async deleteAccount(userId: string): Promise<void> {
        const anonymizedUsername = `deleted-${userId.replace(/-/g, '').slice(0, 12)}`;

        await prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({
                where: { id: userId },
                select: { id: true }
            });

            if (!user) {
                throw new Error('User not found');
            }

            await tx.pushToken.deleteMany({
                where: { userId }
            });

            await tx.notification.deleteMany({
                where: { userId }
            });

            // Cards go with the billing profile (CPF, phone and address).
            await tx.billingProfile.deleteMany({ where: { userId } });
            await tx.eventDraft.deleteMany({ where: { hostId: userId } });
            await tx.userBlock.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
            // The other side keeps the conversation, without what this person wrote.
            await tx.chatMessage.updateMany({
                where: { senderId: userId },
                data: { body: 'Mensagem removida', metadata: Prisma.DbNull }
            });
            await tx.chatMessage.deleteMany({
                where: { dedupeKey: { endsWith: ':dietary' }, conversation: { guestId: userId } }
            });
            await tx.registrationAnswer.deleteMany({ where: { registration: { userId } } });
            await tx.eventReview.updateMany({ where: { userId }, data: { comment: null } });

            await tx.user.update({
                where: { id: userId },
                data: {
                    fullName: 'Conta excluída',
                    username: anonymizedUsername,
                    avatarUrl: null,
                    website: null,
                    occupation: null,
                    bio: null,
                    dietaryRestrictions: [],
                    lookingFor: null,
                    city: null,
                    neighborhood: null,
                    languages: [],
                    phoneNumber: null,
                    expoPushToken: null,
                    email: null,
                    birthDecade: null,
                    pets: null,
                    isSuperhost: false,
                    pixKey: null,
                    pixKeyType: null,
                    pixKeyChangedAt: null,
                    kycConsentAt: null,
                    kycStatus: KycStatus.NOT_SUBMITTED,
                    kycDocumentUrl: null,
                    kycSelfieUrl: null,
                    kycSimilarityScore: null,
                    kycSubmittedAt: null,
                    kycReviewedAt: null,
                    kycRejectionReason: null
                }
            });

        });
    }
}
