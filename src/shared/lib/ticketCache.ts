import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'wellcome.ticket.';
const keyFor = (userId: string, eventId: string) => `${PREFIX}${userId}.${eventId}`;

/** What the ticket screen needs to open at the door without a connection. */
export interface SavedTicket {
    bookingId: string;
    eventId: string;
    title: string;
    eventDate: string;
    location: string;
    coverImageUrl: string | null;
    hostName: string | null;
}

export async function saveTicket(userId: string, ticket: SavedTicket): Promise<void> {
    await AsyncStorage.setItem(keyFor(userId, ticket.eventId), JSON.stringify(ticket)).catch(() => undefined);
}

export async function readTicket(userId: string, eventId: string): Promise<SavedTicket | null> {
    try {
        const saved = await AsyncStorage.getItem(keyFor(userId, eventId));
        return saved ? JSON.parse(saved) as SavedTicket : null;
    } catch {
        return null;
    }
}

/** Saved tickets of events that are not long over, soonest first. */
export async function listTickets(userId: string): Promise<SavedTicket[]> {
    try {
        const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(keyFor(userId, '')));
        const saved = await Promise.all(keys.map((key) => AsyncStorage.getItem(key)));
        const yesterday = Date.now() - 24 * 60 * 60 * 1000;
        return saved
            .flatMap((value) => value ? [JSON.parse(value) as SavedTicket] : [])
            .filter((ticket) => new Date(ticket.eventDate).getTime() > yesterday)
            .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
    } catch {
        return [];
    }
}

export async function removeTicket(userId: string, eventId: string): Promise<void> {
    await AsyncStorage.removeItem(keyFor(userId, eventId)).catch(() => undefined);
}

/** Tickets carry an address, so none stays on the phone after sign-out. */
export async function clearTickets(): Promise<void> {
    try {
        const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
        await Promise.all(keys.map((key) => AsyncStorage.removeItem(key)));
    } catch {
        // Nothing saved, or storage unavailable.
    }
}
