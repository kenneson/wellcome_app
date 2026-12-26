import { supabase } from '@/shared/lib/supabase';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

const wasCancelled = (error: unknown) => (error as { code?: string } | null)?.code === 'ERR_REQUEST_CANCELED';

/** Opens Apple sign-in. Returns false when the person closes it. */
export async function signInWithApple(): Promise<boolean> {
    // Apple signs the hash and Supabase checks it against the original, so a stolen token can't be reused.
    const nonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);

    let credential: AppleAuthentication.AppleAuthenticationCredential;
    try {
        credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
                AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
                AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
            nonce: hashedNonce,
        });
    } catch (error) {
        if (wasCancelled(error)) return false;
        throw new Error('A Apple não confirmou o acesso. Tente novamente.');
    }
    if (!credential.identityToken) throw new Error('A Apple não confirmou o acesso. Tente novamente.');

    const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce,
    });
    if (error) throw error;

    // Apple sends the name only the first time, so it is kept to fill in the profile.
    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
    if (fullName) await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => undefined);
    return true;
}

/** A fresh code that lets the server end the link with Apple when the account is deleted. */
export async function requestAppleRevocationCode(): Promise<string | undefined> {
    const { data: { session } } = await supabase.auth.getSession();
    const appleIdentity = session?.user.identities?.find((identity) => identity.provider === 'apple');
    if (!appleIdentity) return undefined;

    try {
        const credential = await AppleAuthentication.refreshAsync({ user: appleIdentity.id });
        return credential.authorizationCode ?? undefined;
    } catch {
        // Signed in on another kind of device, or closed Apple's screen: the account is deleted all the same.
        return undefined;
    }
}
