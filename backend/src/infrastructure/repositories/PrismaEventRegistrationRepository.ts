import { CreateRegistrationDTO, EventRegistration } from '../../domain/entities/EventRegistration';
import {
    CapacityReconciliationAction,
    EventRegistrationRepository,
    ExpiredRegistration,
} from '../../domain/repositories/EventRegistrationRepository';
import { RegistrationStatus } from '../../domain/value-objects/RegistrationStatus';
import { EventAccessType } from '../../domain/value-objects/EventAccessType';
import {
    calculateRegistrationPaymentDueAt,
    registrationHoldsCapacity,
} from '../../domain/services/RegistrationPaymentPolicy';
import { hostResponseDeadline } from '../../domain/services/HostResponsePolicy';
import { prisma } from '../database/prismaClient';

// Only payments the refund worker can return: see PrismaPaymentRepository.listRefundCandidates.
const REFUNDABLE_PENDING = {
    status: RegistrationStatus.PENDING,
    payment: {
        provider: 'ASAAS',
        providerPaymentId: { not: null },
        status: { in: ['CONFIRMED', 'PARTIALLY_REFUNDED'] as Array<'CONFIRMED' | 'PARTIALLY_REFUNDED'> },
        refundCompletedAt: null,
    },
};

// capacityHeldAt is when we saw the payment; the provider's paidAt may carry only the date.
function isOverdue(booking: {
    capacityHeldAt: Date | null;
    event: { eventDate: Date };
    payment: { paidAt: Date | null; createdAt: Date } | null;
}, now: Date): boolean {
    if (!booking.payment) return false;
    const paidSince = booking.capacityHeldAt ?? booking.payment.paidAt ?? booking.payment.createdAt;
    return hostResponseDeadline(paidSince, booking.event.eventDate) <= now;
}

export class PrismaEventRegistrationRepository implements EventRegistrationRepository {
    async listOverduePaidPending(now: Date): Promise<string[]> {
        const rows = await prisma.booking.findMany({
            where: REFUNDABLE_PENDING,
            select: {
                id: true,
                capacityHeldAt: true,
                event: { select: { eventDate: true } },
                payment: { select: { paidAt: true, createdAt: true } },
            },
            orderBy: { createdAt: 'asc' },
        });
        return rows.filter((row) => isOverdue(row, now)).map((row) => row.id);
    }

    async expireUnanswered(registrationId: string, now: Date): Promise<ExpiredRegistration | null> {
        return prisma.$transaction(async (tx) => {
            const original = await tx.booking.findUnique({ where: { id: registrationId }, select: { eventId: true } });
            if (!original) return null;
            // Same lock as approval and rejection, so the host's answer and the expiry cannot both win.
            await tx.$queryRaw`select id from public.events where id = cast(${original.eventId} as uuid) for update`;
            const participant = { select: { id: true, expoPushToken: true } };
            const booking = await tx.booking.findFirst({
                where: { id: registrationId, ...REFUNDABLE_PENDING },
                select: {
                    capacityHeldAt: true,
                    guest: participant,
                    event: { select: { title: true, eventDate: true, host: participant } },
                    payment: { select: { paidAt: true, createdAt: true } },
                },
            });
            if (!booking || !isOverdue(booking, now)) return null;
            await tx.booking.update({
                where: { id: registrationId },
                data: {
                    status: RegistrationStatus.EXPIRED,
                    capacityHeldAt: null,
                    paymentDueAt: null,
                    rejectionReason: 'Anfitrião não respondeu no prazo. Estorno automático pendente.',
                },
            });
            return {
                eventId: original.eventId,
                eventTitle: booking.event.title,
                guest: booking.guest,
                host: booking.event.host,
            };
        });
    }

    async cancelByParticipant(registrationId: string, data: {
        penaltyRate?: number;
        refundTargetAmount?: number;
        refundReason?: string;
    }): Promise<void> {
        await prisma.booking.update({
            where: { id: registrationId },
            data: {
                status: RegistrationStatus.CANCELLED,
                capacityHeldAt: null,
                paymentDueAt: null,
                cancellationSource: 'PARTICIPANT',
                cancellationPenaltyRate: data.penaltyRate ?? null,
                ...(data.refundTargetAmount !== undefined ? {
                    payment: { update: { refundTargetAmount: data.refundTargetAmount, refundReason: data.refundReason } },
                } : {}),
            },
        });
    }

    async rejectWithGuard(registrationId: string, hostId: string, reason: string): Promise<EventRegistration> {
        return prisma.$transaction(async (tx) => {
            const original = await tx.booking.findUnique({ where: { id: registrationId } });
            if (!original) throw new Error('Registration not found');
            await tx.$queryRaw`select id from public.events where id = cast(${original.eventId} as uuid) for update`;
            const event = await tx.event.findUnique({ where: { id: original.eventId } });
            if (event?.hostId !== hostId) throw new Error('Unauthorized: You are not the host of this event');
            const current = await tx.booking.findUnique({ where: { id: registrationId }, include: { guest: true, event: true, payment: true } });
            if (!current) throw new Error('Registration not found');
            if (current.status === 'REJECTED') return this.mapToDomain(current);
            if (!['PENDING', 'APPROVED', 'WAITLIST'].includes(current.status)) throw new Error('Inscrição encerrada');
            if (event.eventDate <= new Date()) throw new Error('Cannot change registration status for past events');
            const updated = await tx.booking.update({
                where: { id: registrationId },
                data: { status: 'REJECTED', rejectionReason: reason, reviewedBy: hostId, reviewedAt: new Date(), capacityHeldAt: null, paymentDueAt: null },
                include: { guest: true, event: true, payment: true },
            });
            return this.mapToDomain(updated);
        });
    }

    async reconcileEventCapacity(eventId: string, now = new Date()): Promise<CapacityReconciliationAction[]> {
        const rows = await prisma.$queryRaw<Array<{
            action: string;
            booking_id: string;
            user_id: string;
            new_status: string;
        }>>`
            select *
            from private.reconcile_event_capacity(cast(${eventId} as uuid), ${now})
        `;

        return rows.map((row) => ({
            action: row.action as CapacityReconciliationAction['action'],
            bookingId: row.booking_id,
            userId: row.user_id,
            newStatus: row.new_status,
        }));
    }

    async createWithCapacityGuard(
        data: CreateRegistrationDTO,
        now = new Date(),
        reopenBookingId?: string
    ): Promise<EventRegistration> {
        const booking = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`
                select *
                from private.reconcile_event_capacity(cast(${data.eventId} as uuid), ${now})
            `;

            const event = await tx.event.findUnique({
                where: { id: data.eventId },
                include: { bookings: { include: { payment: { select: { status: true } } } } },
            });
            if (!event) throw new Error('Event not found');
            if (event.cancelledAt) throw new Error('Event cancelled');

            const mappedEvent = {
                accessType: event.accessType as EventAccessType,
                requiresApproval: event.requiresApproval,
                price: Number(event.price || 0),
            };
            const occupiedSpots = event.bookings.filter((current) => registrationHoldsCapacity(
                mappedEvent as any,
                {
                    status: current.status as RegistrationStatus,
                    paymentDueAt: current.paymentDueAt ?? undefined,
                    capacityHeldAt: current.capacityHeldAt ?? undefined,
                    paymentStatus: current.payment?.status as any,
                },
                now
            )).length;
            const isFull = Boolean(event.maxGuests && occupiedSpots >= event.maxGuests);
            if (isFull && !event.allowWaitlist) throw new Error('Event is full');

            let status = RegistrationStatus.PENDING;
            if (isFull) {
                status = RegistrationStatus.WAITLIST;
            } else if (Number(event.price || 0) <= 0 && event.accessType === EventAccessType.OPEN && !event.requiresApproval) {
                status = RegistrationStatus.APPROVED;
            }

            const paymentDueAt = Number(event.price || 0) > 0
                && status === RegistrationStatus.PENDING
                ? calculateRegistrationPaymentDueAt({ eventDate: event.eventDate } as any, now)
                : null;

            if (reopenBookingId) {
                // Same booking and payment row, so a late payment of the old charge still finds its owner.
                const reopened = await tx.booking.updateMany({
                    where: {
                        id: reopenBookingId,
                        eventId: data.eventId,
                        userId: data.userId,
                        status: { in: [RegistrationStatus.EXPIRED, RegistrationStatus.CANCELLED] },
                        payment: { status: { in: ['PENDING', 'EXPIRED'] } },
                    },
                    data: {
                        status,
                        paymentDueAt,
                        capacityHeldAt: null,
                        rejectionReason: null,
                        reviewedAt: null,
                        reviewedBy: null,
                        cancellationSource: null,
                        cancellationPenaltyRate: null,
                    },
                });
                if (reopened.count === 0) throw new Error('Registration cannot be reopened');
                await tx.payment.updateMany({
                    where: { bookingId: reopenBookingId, status: 'EXPIRED' },
                    data: { status: 'PENDING' },
                });
                await tx.registrationAnswer.deleteMany({ where: { registrationId: reopenBookingId } });
                return tx.booking.update({
                    where: { id: reopenBookingId },
                    data: {
                        answers: {
                            create: (data.answers ?? []).map((answer) => ({
                                questionId: answer.questionId,
                                answer: answer.answer.trim(),
                            })),
                        },
                    },
                    include: { answers: true },
                });
            }

            return tx.booking.create({
                data: {
                    eventId: data.eventId,
                    userId: data.userId,
                    status,
                    paymentDueAt,
                    ...(data.answers?.length ? {
                        answers: {
                            create: data.answers.map((answer) => ({
                                questionId: answer.questionId,
                                answer: answer.answer.trim(),
                            })),
                        },
                    } : {}),
                },
                include: { answers: true },
            });
        });

        return this.mapToDomain(booking);
    }

    async approveWithCapacityGuard(
        registrationId: string,
        eventId: string,
        hostId: string,
        paymentDueAt: Date | null,
        now = new Date()
    ): Promise<EventRegistration | null> {
        const booking = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`
                select *
                from private.reconcile_event_capacity(cast(${eventId} as uuid), ${now})
            `;

            const event = await tx.event.findUnique({
                where: { id: eventId },
                include: { bookings: { include: { payment: { select: { status: true } } } } },
            });
            if (!event) throw new Error('Event not found');
            if (event.hostId !== hostId) throw new Error('Unauthorized: You are not the host of this event');
            if (event.cancelledAt) throw new Error('Event cancelled');
            const candidate = event.bookings.find((current) => current.id === registrationId);
            if (!candidate || candidate.status !== RegistrationStatus.PENDING) {
                throw new Error('A inscrição não está aguardando aprovação');
            }
            if (Number(event.price) > 0 && !['CONFIRMED', 'PARTIALLY_REFUNDED'].includes(candidate.payment?.status || '')) {
                throw new Error('Aguarde a confirmação do pagamento para aprovar a inscrição');
            }

            const occupiedSpots = event.bookings.filter((current) =>
                current.id !== registrationId && registrationHoldsCapacity(
                    {
                        accessType: event.accessType as EventAccessType,
                        requiresApproval: event.requiresApproval,
                        price: Number(event.price || 0),
                    } as any,
                    {
                        status: current.status as RegistrationStatus,
                        paymentDueAt: current.paymentDueAt ?? undefined,
                        capacityHeldAt: current.capacityHeldAt ?? undefined,
                        paymentStatus: current.payment?.status as any,
                    },
                    now
                )
            ).length;
            if (event.maxGuests && occupiedSpots >= event.maxGuests) return null;

            return tx.booking.update({
                where: { id: registrationId },
                data: {
                    status: RegistrationStatus.APPROVED,
                    reviewedBy: hostId,
                    reviewedAt: now,
                    rejectionReason: null,
                    paymentDueAt,
                    capacityHeldAt: null,
                },
                include: { guest: true, event: true, payment: true },
            });
        });

        return booking ? this.mapToDomain(booking) : null;
    }

    async create(data: CreateRegistrationDTO): Promise<EventRegistration> {
        const booking = await prisma.booking.create({
            data: {
                eventId: data.eventId,
                userId: data.userId,
                status: data.status ?? RegistrationStatus.PENDING,
                paymentDueAt: data.paymentDueAt ?? null,
                ...(data.answers?.length ? {
                    answers: {
                        create: data.answers.map((answer) => ({
                            questionId: answer.questionId,
                            answer: answer.answer.trim(),
                        })),
                    },
                } : {}),
            },
            include: { answers: true },
        });
        return this.mapToDomain(booking);
    }

    async findByEventId(eventId: string): Promise<EventRegistration[]> {
        const bookings = await prisma.booking.findMany({
            where: { eventId }
        });
        return bookings.map(b => this.mapToDomain(b));
    }

    // Find registrations with user data for host management screen
    async findByEventIdWithUser(eventId: string): Promise<EventRegistration[]> {
        const bookings = await prisma.booking.findMany({
            where: { eventId },
            include: {
                guest: true,
                payment: true,
                answers: {
                    include: {
                        question: true
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });
        return bookings.map(b => this.mapToDomain(b));
    }

    async findByUserId(userId: string): Promise<EventRegistration[]> {
        const bookings = await prisma.booking.findMany({
            where: { userId: userId },
            include: { payment: true },
        });
        return bookings.map(b => this.mapToDomain(b));
    }

    async delete(id: string): Promise<void> {
        await prisma.booking.delete({ where: { id } });
    }

    async deleteByEventAndUser(eventId: string, userId: string): Promise<void> {
        await prisma.booking.deleteMany({
            where: {
                eventId: eventId,
                userId: userId
            }
        });
    }

    async updateStatus(
        id: string,
        status: string,
        rejectionReason?: string,
        reviewedBy?: string,
        paymentDueAt?: Date | null
    ): Promise<EventRegistration> {
        const data: any = { status };
        if (rejectionReason) data.rejectionReason = rejectionReason;
        if (reviewedBy) {
            data.reviewedBy = reviewedBy;
            data.reviewedAt = new Date();
        }
        if (paymentDueAt !== undefined) data.paymentDueAt = paymentDueAt;
        if (status !== RegistrationStatus.APPROVED) data.paymentDueAt = null;
        if (status !== RegistrationStatus.PENDING) data.capacityHeldAt = null;

        const booking = await prisma.booking.update({
            where: { id },
            data,
            include: {
                guest: true,
                event: true,
                payment: true
            }
        });

        return this.mapToDomain(booking);
    }

    async findById(id: string): Promise<EventRegistration | null> {
        const booking = await prisma.booking.findUnique({
            where: { id },
            include: {
                guest: true, // Include guest for push token if needed later
                event: true,
                payment: true
            }
        });

        if (!booking) return null;
        return this.mapToDomain(booking);
    }

    async checkIn(id: string, hostId: string, now = new Date()): Promise<boolean> {
        const updated = await prisma.booking.updateMany({
            where: { id, status: RegistrationStatus.APPROVED, checkedInAt: null, event: { hostId } },
            data: { checkedInAt: now, checkedInBy: hostId },
        });
        return updated.count === 1;
    }

    private mapToDomain(prismaBooking: any): EventRegistration {
        return {
            id: prismaBooking.id,
            eventId: prismaBooking.eventId,
            userId: prismaBooking.userId,
            status: prismaBooking.status as RegistrationStatus,
            reviewedAt: prismaBooking.reviewedAt,
            reviewedBy: prismaBooking.reviewedBy,
            rejectionReason: prismaBooking.rejectionReason,
            paymentDueAt: prismaBooking.paymentDueAt ?? undefined,
            capacityHeldAt: prismaBooking.capacityHeldAt ?? undefined,
            attendedBefore: prismaBooking.attendedBefore,
            noShowCount: prismaBooking.noShowCount,
            checkedInAt: prismaBooking.checkedInAt ?? null,
            user: prismaBooking.guest ? {
                id: prismaBooking.guest.id,
                fullName: prismaBooking.guest.fullName,
                avatarUrl: prismaBooking.guest.avatarUrl,
                occupation: prismaBooking.guest.occupation,
                bio: prismaBooking.guest.bio,
                website: prismaBooking.guest.website,
                lookingFor: prismaBooking.guest.lookingFor,
                city: prismaBooking.guest.city,
                neighborhood: prismaBooking.guest.neighborhood,
                languages: prismaBooking.guest.languages,
                dietaryRestrictions: prismaBooking.guest.dietaryRestrictions,
                expoPushToken: prismaBooking.guest.expoPushToken,
                phoneNumber: prismaBooking.guest.phoneNumber || prismaBooking.guest.phone_number || prismaBooking.guest.phone || null,
                updatedAt: prismaBooking.guest.updatedAt
            } : undefined,
            event: prismaBooking.event ? {
                id: prismaBooking.event.id,
                hostId: prismaBooking.event.hostId,
                title: prismaBooking.event.title,
                eventDate: prismaBooking.event.eventDate,
                endTime: prismaBooking.event.endTime,
                cancelledAt: prismaBooking.event.cancelledAt,
                location: prismaBooking.event.location,
                updatedAt: prismaBooking.event.updatedAt,
                price: prismaBooking.event.price
            } as any : undefined,
            paymentStatus: prismaBooking.payment?.status,
            paymentProviderStatus: prismaBooking.payment?.providerStatus,
            answers: prismaBooking.answers ? prismaBooking.answers.map((a: any) => ({
                questionId: a.questionId,
                question: a.question?.question || '',
                answer: a.answer
            })) : [],
            createdAt: prismaBooking.createdAt,
            updatedAt: prismaBooking.updatedAt
        };
    }
}
