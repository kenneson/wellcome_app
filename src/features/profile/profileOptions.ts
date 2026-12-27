import { formatPhone, onlyDigits } from '@/shared/lib/paymentValidation';

export const LOOKING_FOR_OPTIONS = [
    { label: 'Participar', value: 'comer', icon: 'restaurant-outline' },
    { label: 'Receber', value: 'cozinhar', icon: 'home-outline' },
    { label: 'Os dois', value: 'ambos', icon: 'people-outline' },
] as const;

const LOOKING_FOR_DESCRIPTION: Record<string, string> = {
    comer: 'Participar de eventos',
    cozinhar: 'Receber pessoas em eventos',
    ambos: 'Participar e receber em eventos',
};

/** The sign-up form stores free text in this field, so anything unknown is shown as written. */
export function describeLookingFor(value: string): string {
    return LOOKING_FOR_DESCRIPTION[value] ?? value;
}

export const LANGUAGE_OPTIONS = ['Português', 'Inglês', 'Espanhol', 'Libras'];

export const DIETARY_OPTIONS = ['Vegetariano', 'Vegano', 'Sem glúten', 'Sem lactose', 'Frutos do mar', 'Amendoim'];

const same = (first: string, second: string) => first.localeCompare(second, 'pt-BR', { sensitivity: 'base' }) === 0;

const NOTHING = ['nenhuma', 'nenhum', 'não', 'não tenho'];

/** Cleans a saved list: no blanks, no repeats, option spelling, and "Nenhuma" means an empty list. */
export function normalizeList(values: readonly string[] | null | undefined, options: readonly string[]): string[] {
    const result: string[] = [];
    for (const raw of values ?? []) {
        const value = raw.trim();
        if (!value || NOTHING.some((word) => same(word, value))) continue;
        const known = options.find((option) => same(option, value)) ?? value.charAt(0).toUpperCase() + value.slice(1);
        if (!result.some((item) => same(item, known))) result.push(known);
    }
    return result;
}

export function toggleItem(values: readonly string[], item: string): string[] {
    return values.includes(item) ? values.filter((value) => value !== item) : [...values, item];
}

/** Accepts numbers saved or pasted with the country code, which the mask would otherwise cut at the end. */
export function formatProfilePhone(value: string): string {
    const digits = onlyDigits(value);
    return formatPhone(digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits);
}
