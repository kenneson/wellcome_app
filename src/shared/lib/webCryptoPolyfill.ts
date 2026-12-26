import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

// React Native has no WebCrypto. Without it, Supabase would create the PKCE secret with
// Math.random and send it in clear text instead of its SHA-256.
if (Platform.OS !== 'web') {
    const scope = globalThis as { crypto?: { getRandomValues?: unknown; subtle?: unknown } };
    const current = scope.crypto ?? {};
    if (!current.getRandomValues || !current.subtle) {
        Object.defineProperty(globalThis, 'crypto', {
            configurable: true,
            value: {
                getRandomValues: Crypto.getRandomValues,
                randomUUID: Crypto.randomUUID,
                subtle: {
                    digest: (algorithm: string | { name: string }, data: BufferSource) => Crypto.digest(
                        (typeof algorithm === 'string' ? algorithm : algorithm.name) as Crypto.CryptoDigestAlgorithm,
                        data
                    ),
                },
            },
        });
    }
}
