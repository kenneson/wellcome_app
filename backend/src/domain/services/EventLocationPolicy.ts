import { Event } from '../entities/Event';
import { EventRegistration } from '../entities/EventRegistration';

/** The host's exact address is only for guests whose registration is approved and, when paid, settled. */
export function guestCanSeeExactLocation(
    event: Pick<Event, 'price'>,
    registration: Pick<EventRegistration, 'status' | 'paymentStatus'>
): boolean {
    return registration.status === 'APPROVED'
        && (Number(event.price) <= 0 || registration.paymentStatus === 'CONFIRMED');
}

export function publicLocationLabel(event: { city?: string | null; state?: string | null }): string {
    return [event.city, event.state].filter(Boolean).join(' - ') || 'Local exato informado após a confirmação';
}
