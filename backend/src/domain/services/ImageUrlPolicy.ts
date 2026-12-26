/**
 * Images must come from our storage, or from Google for the photo of a Google account.
 * Any other address would let its owner see the IP of everyone who opens the screen.
 */
export function isTrustedImageUrl(value: string, storageUrl = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL): boolean {
    try {
        const url = new URL(value);
        if (storageUrl && url.origin === new URL(storageUrl).origin) return true;
        return url.protocol === 'https:' && (url.hostname.endsWith('.googleusercontent.com') || !storageUrl);
    } catch {
        return false;
    }
}
