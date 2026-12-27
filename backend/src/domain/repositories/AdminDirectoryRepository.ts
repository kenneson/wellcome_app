export interface DirectoryQuery {
    /** Matched without accents or case. Empty lists everything. */
    search: string;
    limit: number;
    offset: number;
}

export type UserStatusFilter = 'ALL' | 'SUSPENDED';
export type EventStatusFilter = 'ALL' | 'UPCOMING' | 'CANCELLED';

/** Only what the panel shows: no phone, address, Pix key, balance or documents. */
export interface DirectoryUser {
    id: string;
    fullName: string | null;
    email: string | null;
    city: string | null;
    avatarUrl: string | null;
    isAdmin: boolean;
    createdAt: Date | null;
    suspendedAt: Date | null;
    suspensionReason: string | null;
    eventCount: number;
}

/** The exact address stays out: it can be someone's home. */
export interface DirectoryEvent {
    id: string;
    title: string;
    coverImageUrl: string | null;
    eventDate: Date;
    endTime: Date | null;
    city: string | null;
    price: number;
    cancelledAt: Date | null;
    cancellationReason: string | null;
    confirmedGuests: number;
    /** Payments that go back to guests if the event is cancelled now. */
    refundablePayments: number;
    host: { id: string; fullName: string | null; suspendedAt: Date | null };
}

export interface DirectoryPage<T> {
    items: T[];
    total: number;
}

export interface AdminDirectoryRepository {
    listUsers(query: DirectoryQuery & { status: UserStatusFilter }): Promise<DirectoryPage<DirectoryUser>>;
    listEvents(query: DirectoryQuery & { status: EventStatusFilter }): Promise<DirectoryPage<DirectoryEvent>>;
}
