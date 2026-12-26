import { Platform } from 'react-native';

type LocalAuthentication = typeof import('expo-local-authentication');

function loadModule(): LocalAuthentication | null {
    try {
        // Older builds of the app do not have this native module.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        return require('expo-local-authentication');
    } catch {
        return null;
    }
}

/**
 * Asks for Face ID, fingerprint or the phone passcode before a sensitive change.
 * Phones without any lock pass, because the server also holds withdrawals after a key change.
 */
export async function confirmIdentity(promptMessage: string): Promise<boolean> {
    if (Platform.OS === 'web') return true;
    const auth = loadModule();
    if (!auth) return true;
    if (await auth.getEnrolledLevelAsync() === auth.SecurityLevel.NONE) return true;
    const result = await auth.authenticateAsync({ promptMessage, cancelLabel: 'Cancelar' });
    return result.success;
}
