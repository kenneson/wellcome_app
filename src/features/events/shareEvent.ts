import { Share } from 'react-native';

type SharedEvent = { title: string; date?: Date | string | null; city?: string | null };

/** Opens the system share sheet with an invitation. Closing it is not an error. */
export async function shareEvent({ title, date, city }: SharedEvent): Promise<void> {
    const day = date
        ? new Date(date).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
        : '';
    const details = [day, city].filter(Boolean).join(', em ');
    try {
        await Share.share({ message: `Vamos? “${title}”${details ? `, ${details}` : ''}. Procure pelo nome do evento no app Wellcome.` });
    } catch {
        // The person closed the sheet or the device cannot share.
    }
}
