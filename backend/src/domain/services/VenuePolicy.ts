export const VENUE_TYPES = ['CONDO', 'RENTED', 'OUTDOOR', 'HOME'] as const;
export type VenueType = typeof VENUE_TYPES[number];

export const VENUE_PERMISSION_MESSAGE = 'Confirme que você tem permissão para fazer o evento neste lugar';

/** Shared, rented and public places have rules of their own; the host answers for having permission. */
export function venueNeedsPermission(venueType: VenueType | null | undefined): boolean {
    return Boolean(venueType) && venueType !== 'HOME';
}
