import { EventRegistration } from '../../domain/entities/EventRegistration';
import { EventRegistrationRepository } from '../../domain/repositories/EventRegistrationRepository';
import { EventRepository } from '../../domain/repositories/EventRepository';
import { EventAccessType } from '../../domain/value-objects/EventAccessType';
import { ModerationRepository } from '../../domain/repositories/ModerationRepository';
import { NotificationType } from '../../domain/value-objects/NotificationType';
import { PaymentStatus } from '../../domain/value-objects/PaymentStatus';
import { RegistrationStatus } from '../../domain/value-objects/RegistrationStatus';
import { SendNotificationUseCase } from './SendNotificationUseCase';
import { isEventOpenForRegistration } from '../../domain/services/EventAvailability';
import {
    calculateRegistrationPaymentDueAt,
    eventRequiresHostApproval,
    registrationHoldsCapacity,
} from '../../domain/services/RegistrationPaymentPolicy';
import { ChatService } from '../services/ChatService';

export interface JoinEventDTO {
    eventId: string;
    userId: string;
    answers?: { questionId: string; answer: string }[];
}

/** Deliberately vague: the person must not learn that they were blocked. */
export class RegistrationUnavailableError extends Error {
    constructor() {
        super('Este evento não está disponível para inscrição.');
        this.name = 'RegistrationUnavailableError';
    }
}

export class JoinEventUseCase {
    constructor(
        private eventRegistrationRepository: EventRegistrationRepository,
        private eventRepository: EventRepository,
        private sendNotificationUseCase: SendNotificationUseCase,
        private chatService?: ChatService,
        private blocks?: Pick<ModerationRepository, 'isBlockedEitherWay'>
    ) { }

    async execute(data: JoinEventDTO): Promise<EventRegistration> {
        const event = await this.eventRepository.findById(data.eventId);

        if (!event) {
            throw new Error('Event not found');
        }

        if (!isEventOpenForRegistration(event)) {
            throw new Error('Registration deadline has passed');
        }

        if (event.hostId === data.userId) {
            throw new Error('Host cannot join their own event');
        }

        await this.eventRegistrationRepository.reconcileEventCapacity?.(data.eventId);

        const existingRegistrations = await this.eventRegistrationRepository.findByUserId(data.userId);
        const existingForEvent = existingRegistrations.find(r => r.eventId === data.eventId);

        const alreadyIn = existingForEvent
            && [RegistrationStatus.PENDING, RegistrationStatus.APPROVED, RegistrationStatus.WAITLIST].includes(existingForEvent.status);
        if (!alreadyIn && await this.blocks?.isBlockedEitherWay(data.userId, event.hostId)) {
            throw new RegistrationUnavailableError();
        }

        const canReopen = Boolean(existingForEvent && this.eventRegistrationRepository.createWithCapacityGuard)
            && [RegistrationStatus.EXPIRED, RegistrationStatus.CANCELLED].includes(existingForEvent!.status)
            && [PaymentStatus.PENDING, PaymentStatus.EXPIRED].includes(existingForEvent!.paymentStatus as PaymentStatus);

        if (existingForEvent && !canReopen) {
            // Never cascade-delete financial history or an in-flight refund when retrying a join.
            if (existingForEvent.paymentStatus) return existingForEvent;
            if (
                existingForEvent.status === RegistrationStatus.REJECTED ||
                existingForEvent.status === RegistrationStatus.CANCELLED ||
                existingForEvent.status === RegistrationStatus.EXPIRED
            ) {
                await this.eventRegistrationRepository.deleteByEventAndUser(data.eventId, data.userId);
            } else {
                return existingForEvent;
            }
        }

        let registration: EventRegistration;
        if (this.eventRegistrationRepository.createWithCapacityGuard) {
            registration = await this.eventRegistrationRepository.createWithCapacityGuard({
                eventId: data.eventId,
                userId: data.userId,
                answers: data.answers,
            }, undefined, canReopen ? existingForEvent!.id : undefined);
        } else {
            const reservedBookings = event.bookings?.filter((booking) =>
                registrationHoldsCapacity(event, booking)
            ) || [];
            const isFull = Boolean(event.maxGuests && reservedBookings.length >= event.maxGuests);

            if (isFull && !event.allowWaitlist) throw new Error('Event is full');

            let initialStatus = RegistrationStatus.PENDING;
            if (isFull && event.allowWaitlist) initialStatus = RegistrationStatus.WAITLIST;
            else if (Number(event.price) <= 0 && event.accessType === EventAccessType.OPEN && !eventRequiresHostApproval(event)) {
                initialStatus = RegistrationStatus.APPROVED;
            }

            registration = await this.eventRegistrationRepository.create({
                eventId: data.eventId,
                userId: data.userId,
                status: initialStatus,
                paymentDueAt:
                    Number(event.price) > 0
                    && initialStatus === RegistrationStatus.PENDING
                        ? calculateRegistrationPaymentDueAt(event)
                        : null,
                answers: data.answers,
            });
        }

        const initialStatus = registration.status;

        // Notify host about the candidate. Paid events still require host approval before final confirmation.
        if (event.host && Number(event.price) <= 0 && initialStatus !== RegistrationStatus.WAITLIST) {
            const isPending = initialStatus === RegistrationStatus.PENDING;
            const notificationTitle = isPending ? 'Solicitação de inscrição!' : 'Nova inscrição confirmada!';
            const notificationBody = isPending
                ? `Alguém quer participar do seu evento "${event.title}" e aguarda aprovação.`
                : `Alguém se inscreveu no seu evento "${event.title}"!`;
            const notificationType = isPending ? NotificationType.NEW_REGISTRATION_PENDING : NotificationType.NEW_REGISTRATION_CONFIRMED;

            await this.sendNotificationUseCase.execute(
                event.host.id,
                event.host.expoPushToken || null,
                notificationTitle,
                notificationBody,
                notificationType,
                { eventId: event.id }
            );
        }

        await this.chatService?.recordBookingCreated(registration.id).catch((error) =>
            console.error('Failed to record booking in chat', error)
        );
        return registration;
    }
}
