import { EventRegistration, CreateRegistrationDTO } from '../entities/EventRegistration';

export interface CapacityReconciliationAction {
    action: 'EXPIRED' | 'PROMOTED';
    bookingId: string;
    userId: string;
    newStatus: string;
}

export interface ExpiredRegistration {
    eventId: string;
    eventTitle: string;
    guest: { id: string; expoPushToken: string | null };
    host: { id: string; expoPushToken: string | null };
}

export interface EventRegistrationRepository {
    /** Marks the ticket as used. False when it was already used or is no longer approved. */
    checkIn(id: string, hostId: string, now?: Date): Promise<boolean>;
    /** Ids of paid registrations still pending after the host response deadline. */
    listOverduePaidPending?(now: Date): Promise<string[]>;
    /** Expires one overdue registration, or returns null when it is no longer overdue. */
    expireUnanswered?(registrationId: string, now: Date): Promise<ExpiredRegistration | null>;
    /** Cancels the booking and, when paid, stores its refund target in the same write. */
    cancelByParticipant?(registrationId: string, data: {
        penaltyRate?: number;
        refundTargetAmount?: number;
        refundReason?: string;
    }): Promise<void>;
    rejectWithGuard?(registrationId: string, hostId: string, reason: string): Promise<EventRegistration>;
    create(data: CreateRegistrationDTO): Promise<EventRegistration>;
    findByEventId(eventId: string): Promise<EventRegistration[]>;
    findByEventIdWithUser(eventId: string): Promise<EventRegistration[]>;
    findByUserId(userId: string): Promise<EventRegistration[]>;
    delete(id: string): Promise<void>;
    deleteByEventAndUser(eventId: string, userId: string): Promise<void>;
    updateStatus(
        id: string,
        status: string,
        rejectionReason?: string,
        reviewedBy?: string,
        paymentDueAt?: Date | null
    ): Promise<EventRegistration>;
    findById(id: string): Promise<EventRegistration | null>;
    reconcileEventCapacity?(eventId: string, now?: Date): Promise<CapacityReconciliationAction[]>;
    /** With reopenBookingId, restarts an expired or cancelled booking whose charge was never paid. */
    createWithCapacityGuard?(data: CreateRegistrationDTO, now?: Date, reopenBookingId?: string): Promise<EventRegistration>;
    approveWithCapacityGuard?(
        registrationId: string,
        eventId: string,
        hostId: string,
        paymentDueAt: Date | null,
        now?: Date
    ): Promise<EventRegistration | null>;
}
