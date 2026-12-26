import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Keychain and Keystore entries should stay under 2 KB, and a session is bigger than that.
const CHUNK_SIZE = 1800;
const INSTALL_MARKER = 'wellcome.secure-session.installed';
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

// The index points to one complete copy ("generation:chunks"), so a write that is
// interrupted halfway leaves the previous copy readable.
const chunkKey = (key: string, generation: number, index: number) => `${key}.${generation}.${index}`;

async function readIndex(key: string): Promise<{ generation: number; chunks: number } | null> {
    const raw = await SecureStore.getItemAsync(key, OPTIONS);
    const match = raw?.match(/^(\d+):(\d+)$/);
    return match ? { generation: Number(match[1]), chunks: Number(match[2]) } : null;
}

async function removeCopy(key: string, copy: { generation: number; chunks: number }) {
    for (let i = 0; i < copy.chunks; i += 1) {
        await SecureStore.deleteItemAsync(chunkKey(key, copy.generation, i), OPTIONS);
    }
}

async function secureGet(key: string): Promise<string | null> {
    const index = await readIndex(key);
    if (!index) return null;
    let value = '';
    for (let i = 0; i < index.chunks; i += 1) {
        const chunk = await SecureStore.getItemAsync(chunkKey(key, index.generation, i), OPTIONS);
        if (chunk === null) return null;
        value += chunk;
    }
    return value;
}

async function secureSet(key: string, value: string) {
    const previous = await readIndex(key).catch(() => null);
    const generation = previous?.generation === 0 ? 1 : 0;
    const chunks = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < chunks; i += 1) {
        await SecureStore.setItemAsync(
            chunkKey(key, generation, i),
            value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
            OPTIONS
        );
    }
    await SecureStore.setItemAsync(key, `${generation}:${chunks}`, OPTIONS);
    if (previous) await removeCopy(key, previous);
}

async function secureRemove(key: string) {
    const index = await readIndex(key).catch(() => null);
    await SecureStore.deleteItemAsync(key, OPTIONS);
    if (index) await removeCopy(key, index);
}

async function nativeGet(key: string): Promise<string | null> {
    // Versions before this one kept the session unencrypted: move it once.
    const legacy = await AsyncStorage.getItem(key);
    if (legacy !== null) {
        await secureSet(key, legacy);
        await AsyncStorage.removeItem(key);
        await AsyncStorage.setItem(INSTALL_MARKER, '1');
        return legacy;
    }
    // The iPhone keychain survives uninstalling, but whoever reinstalls expects to be signed out.
    if (await AsyncStorage.getItem(INSTALL_MARKER) === null) {
        await secureRemove(key);
        return null;
    }
    return secureGet(key);
}

/** Session storage for Supabase: encrypted by the phone, plain browser storage on web. */
export const sessionStorage = {
    async getItem(key: string): Promise<string | null> {
        if (Platform.OS === 'web') return typeof window === 'undefined' ? null : AsyncStorage.getItem(key);
        try {
            return await nativeGet(key);
        } catch (error) {
            // For example, a backup restored on another phone cannot be decrypted. Ask to sign in again.
            console.warn('Stored session could not be read', error);
            return null;
        }
    },
    async setItem(key: string, value: string): Promise<void> {
        if (Platform.OS === 'web') {
            if (typeof window !== 'undefined') await AsyncStorage.setItem(key, value);
            return;
        }
        await secureSet(key, value);
        await AsyncStorage.setItem(INSTALL_MARKER, '1');
    },
    async removeItem(key: string): Promise<void> {
        if (Platform.OS === 'web') {
            if (typeof window !== 'undefined') await AsyncStorage.removeItem(key);
            return;
        }
        await AsyncStorage.removeItem(key);
        await secureRemove(key);
    },
};
