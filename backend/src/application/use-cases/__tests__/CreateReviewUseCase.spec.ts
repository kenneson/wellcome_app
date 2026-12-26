import { CreateReviewUseCase, ReviewNotAllowedError } from '../CreateReviewUseCase';

const HOUR = 3_600_000;
const confirmed = { userId: 'guest-1', status: 'APPROVED', paymentStatus: 'CONFIRMED' };

function setup(event: Record<string, unknown> | null = {}) {
    const reviews = { create: jest.fn(async (data: object) => ({ id: 'review-1', ...data })) };
    const events = {
        findById: jest.fn().mockResolvedValue(event && {
            id: 'event-1', hostId: 'host-1', title: 'Jantar', price: 80, reviews: [], bookings: [confirmed],
            eventDate: new Date(Date.now() - 5 * HOUR), endTime: new Date(Date.now() - HOUR), ...event,
        }),
    };
    const useCase = new CreateReviewUseCase(reviews as any, events as any, { execute: jest.fn() } as any);
    const review = (userId = 'guest-1') => useCase.execute({ eventId: 'event-1', userId, rating: 5 });
    return { reviews, review };
}

describe('CreateReviewUseCase', () => {
    it('accepts a confirmed guest after the event', async () => {
        const { reviews, review } = setup();
        await review();
        expect(reviews.create).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['a missing event', null, 'guest-1'],
        ['the host', {}, 'host-1'],
        ['someone who was not there', {}, 'stranger'],
        ['a refused guest', { bookings: [{ ...confirmed, status: 'REJECTED' }] }, 'guest-1'],
        ['a guest who did not pay', { bookings: [{ ...confirmed, paymentStatus: 'PENDING' }] }, 'guest-1'],
        ['an event that is still on', { endTime: new Date(Date.now() + HOUR) }, 'guest-1'],
        ['a cancelled event', { cancelledAt: new Date() }, 'guest-1'],
        ['a second review', { reviews: [{ userId: 'guest-1' }] }, 'guest-1'],
    ])('refuses %s', async (_case, event, userId) => {
        const { reviews, review } = setup(event as any);
        await expect(review(userId)).rejects.toBeInstanceOf(ReviewNotAllowedError);
        expect(reviews.create).not.toHaveBeenCalled();
    });
});
