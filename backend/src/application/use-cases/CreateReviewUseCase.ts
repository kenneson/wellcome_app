import { EventReviewRepository } from '../../domain/repositories/EventReviewRepository';
import { EventRepository } from '../../domain/repositories/EventRepository';
import { EventReview } from '../../domain/entities/EventReview';
import { SendNotificationUseCase } from './SendNotificationUseCase';
import { guestCanSeeExactLocation } from '../../domain/services/EventLocationPolicy';
import { NotificationType } from '../../domain/value-objects/NotificationType';

/** Message is shown to the user as is. */
export class ReviewNotAllowedError extends Error {}

export class CreateReviewUseCase {
    constructor(
        private reviewRepository: EventReviewRepository,
        private eventRepository: EventRepository,
        private sendNotificationUseCase: SendNotificationUseCase
    ) { }

    async execute(data: { eventId: string; userId: string; rating: number; comment?: string }): Promise<EventReview> {
        if (data.rating < 1 || data.rating > 5) {
            throw new Error('Rating must be between 1 and 5');
        }

        const event = await this.eventRepository.findById(data.eventId);
        if (!event) throw new ReviewNotAllowedError('Evento não encontrado.');
        if (event.hostId === data.userId) throw new ReviewNotAllowedError('Você não pode avaliar o próprio evento.');
        const attended = (event.bookings ?? []).some((booking) => booking.userId === data.userId
            && guestCanSeeExactLocation(event, booking));
        if (!attended || event.cancelledAt) throw new ReviewNotAllowedError('Só quem participou do evento pode avaliar.');
        if (new Date(event.endTime ?? event.eventDate) > new Date()) {
            throw new ReviewNotAllowedError('Você poderá avaliar depois que o evento terminar.');
        }
        if (event.reviews?.some((review) => review.userId === data.userId)) {
            throw new ReviewNotAllowedError('Você já avaliou este evento.');
        }

        const review = await this.reviewRepository.create({
            eventId: data.eventId,
            userId: data.userId,
            rating: data.rating,
            comment: data.comment || null
        });

        // Notify Host
        if (event.host) {
            const reviewerName = review.user?.fullName || 'Um usuário';
            await this.sendNotificationUseCase.execute(
                event.host.id,
                event.host.expoPushToken || null,
                'Nova Avaliação! ⭐',
                `${reviewerName} avaliou seu evento "${event.title}" com ${data.rating} estrelas.`,
                NotificationType.NEW_REVIEW,
                { eventId: event.id }
            );
        }

        return review;
    }
}
