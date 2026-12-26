import { userService } from '@/services/api/UserService';
import { clearTickets } from '@/shared/lib/ticketCache';
import { supabase } from '@/shared/lib/supabase';

const PUSH_CLEANUP_TIMEOUT_MS = 4_000;

/** Ends the session here and stops this phone from receiving the account's notifications. */
export async function signOutOfDevice(userId: string | null): Promise<void> {
    if (userId) {
        // Must run while the session is still valid, but a slow connection can't hold the person in.
        await Promise.race([
            userService.updateProfile(userId, { expo_push_token: null }).catch(() => undefined),
            new Promise((resolve) => setTimeout(resolve, PUSH_CLEANUP_TIMEOUT_MS)),
        ]);
    }
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    await clearTickets();
}
