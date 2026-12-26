import { EventRegistrationRepository } from '../../domain/repositories/EventRegistrationRepository';
import { NotificationType } from '../../domain/value-objects/NotificationType';
import { SendNotificationUseCase } from '../use-cases/SendNotificationUseCase';

/**
 * Closes paid registrations the host never answered. An EXPIRED registration with a
 * confirmed payment joins the durable queue of RegistrationRefundService, which refunds it in full.
 *
 * While disabled it only reports how many registrations are overdue, so the first run in
 * production, which may refund old stuck payments, is a deliberate choice.
 */
export class UnansweredRegistrationService {
    private lastReported = 0;

    constructor(
        private registrations: Pick<EventRegistrationRepository,
            'listOverduePaidPending' | 'expireUnanswered' | 'reconcileEventCapacity'>,
        private notifications: SendNotificationUseCase,
        private enabled: boolean,
    ) {}

    async reconcile(now = new Date()): Promise<void> {
        const overdue = await this.registrations.listOverduePaidPending?.(now) ?? [];
        if (!this.enabled) {
            if (overdue.length !== this.lastReported) {
                console.warn('Paid registrations without host response; automatic refund is disabled', { count: overdue.length });
                this.lastReported = overdue.length;
            }
            return;
        }
        for (const id of overdue) {
            try { await this.expire(id, now); }
            catch (error) {
                console.error('Unanswered registration not closed; will retry', {
                    registrationId: id, error: error instanceof Error ? error.message : 'Unknown error',
                });
            }
        }
    }

    private async expire(id: string, now: Date): Promise<void> {
        const expired = await this.registrations.expireUnanswered?.(id, now);
        // The host answered, or another instance closed it first.
        if (!expired) return;

        // The refund is already queued: failures below must not hide each other.
        const steps = [
            () => this.registrations.reconcileEventCapacity?.(expired.eventId),
            () => this.notifications.execute(
                expired.guest.id, expired.guest.expoPushToken, 'Anfitrião não respondeu a tempo',
                `Sua inscrição em "${expired.eventTitle}" foi encerrada e a devolução integral está em processamento.`,
                NotificationType.REGISTRATION_EXPIRED, { eventId: expired.eventId },
            ),
            () => this.notifications.execute(
                expired.host.id, expired.host.expoPushToken, 'Inscrição encerrada sem resposta',
                `O prazo para responder uma inscrição em "${expired.eventTitle}" terminou. O participante receberá o valor de volta.`,
                NotificationType.REGISTRATION_EXPIRED, { eventId: expired.eventId },
            ),
        ];
        for (const step of steps) {
            try { await step(); }
            catch (error) {
                console.error('Unanswered registration closed; follow-up failed', {
                    registrationId: id, error: error instanceof Error ? error.message : 'Unknown error',
                });
            }
        }
    }
}
