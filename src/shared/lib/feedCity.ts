import { getMunicipality, type Municipality } from '@/shared/lib/municipalities';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'wellcome.feedCity';

/** Last city chosen by hand, used when the phone's location is not available. */
export async function rememberFeedCity(id: number): Promise<void> {
    await AsyncStorage.setItem(KEY, String(id)).catch(() => undefined);
}

export async function readFeedCity(): Promise<Municipality | undefined> {
    const saved = await AsyncStorage.getItem(KEY).catch(() => null);
    return saved ? getMunicipality(Number(saved)) : undefined;
}
