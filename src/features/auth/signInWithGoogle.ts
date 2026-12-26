import { supabase } from '@/shared/lib/supabase';
import * as WebBrowser from 'expo-web-browser';

/** Reads the one-time code Supabase adds to the return link, or throws when sign-in was refused. */
export function readAuthCode(url: string): string {
    const params = new URLSearchParams(url.split('#')[0].split('?')[1] ?? '');
    const code = params.get('code');
    if (!code) throw new Error('O Google não confirmou o acesso. Tente novamente.');
    return code;
}

/** Opens Google sign-in. Returns false when the person closes the browser. */
export async function signInWithGoogle(redirectTo: string): Promise<boolean> {
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return false;

    // The code is useless without the secret kept on this phone, unlike the tokens the old flow put in the link.
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(readAuthCode(result.url));
    if (exchangeError) throw exchangeError;
    return true;
}
