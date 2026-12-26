import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { sessionStorage } from '../secureSessionStorage';

jest.mock('@react-native-async-storage/async-storage', () => {
    const data = new Map<string, string>();
    return {
        __esModule: true,
        default: {
            data,
            getItem: jest.fn(async (key: string) => data.get(key) ?? null),
            setItem: jest.fn(async (key: string, value: string) => { data.set(key, value); }),
            removeItem: jest.fn(async (key: string) => { data.delete(key); }),
        },
    };
});
jest.mock('expo-secure-store', () => {
    const data = new Map<string, string>();
    return {
        data,
        AFTER_FIRST_UNLOCK: 0,
        getItemAsync: jest.fn(async (key: string) => data.get(key) ?? null),
        setItemAsync: jest.fn(async (key: string, value: string) => { data.set(key, value); }),
        deleteItemAsync: jest.fn(async (key: string) => { data.delete(key); }),
    };
});

const plain = (AsyncStorage as unknown as { data: Map<string, string> }).data;
const secure = (SecureStore as unknown as { data: Map<string, string> }).data;
const KEY = 'sb-test-auth-token';
const session = (letter: string) => letter.repeat(4000);

describe('sessionStorage', () => {
    beforeEach(() => { plain.clear(); secure.clear(); });

    it('splits a long session and leaves nothing behind after sign-out', async () => {
        await sessionStorage.setItem(KEY, session('a'));
        await sessionStorage.setItem(KEY, session('b'));
        expect(await sessionStorage.getItem(KEY)).toBe(session('b'));
        expect([...secure.values()].every((value) => value.length <= 1800)).toBe(true);
        expect([...plain.values()].join('')).not.toContain('b');
        await sessionStorage.removeItem(KEY);
        expect(secure.size).toBe(0);
    });

    it('moves the session of an older version instead of signing the person out', async () => {
        plain.set(KEY, session('a'));
        expect(await sessionStorage.getItem(KEY)).toBe(session('a'));
        expect(plain.has(KEY)).toBe(false);
        expect(await sessionStorage.getItem(KEY)).toBe(session('a'));
    });

    it('keeps the previous session when a write stops halfway', async () => {
        await sessionStorage.setItem(KEY, session('a'));
        (SecureStore.setItemAsync as jest.Mock)
            .mockImplementationOnce(async (key: string, value: string) => { secure.set(key, value); })
            .mockRejectedValueOnce(new Error('interrupted'));
        await expect(sessionStorage.setItem(KEY, session('b'))).rejects.toThrow('interrupted');
        expect(await sessionStorage.getItem(KEY)).toBe(session('a'));
    });

    it('ignores a session left in the keychain by a previous installation', async () => {
        await sessionStorage.setItem(KEY, session('a'));
        plain.clear();
        expect(await sessionStorage.getItem(KEY)).toBeNull();
        expect(secure.size).toBe(0);
    });
});
