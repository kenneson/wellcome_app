export const EVENT_TYPES = [
    'Café da manhã', 'Brunch', 'Almoço', 'Lanche', 'Jantar', 'Degustação', 'Pic-nic', 'Coquetel', 'Outro',
] as const;

export const CUISINE_TYPES: readonly string[] = [
    'Africana', 'Alemã', 'Asiática', 'Árabe', 'Argentina', 'Baiana', 'Brasileira', 'Carnes',
    'Café colonial', 'Chinesa', 'Colombiana', 'Contemporânea', 'Coreana', 'Crepes',
    'Doces e bolos', 'Espanhola', 'Francesa', 'Frutos do mar', 'Gaúcha', 'Grega',
    'Hambúrguer', 'Indiana', 'Italiana', 'Japonesa', 'Lanches', 'Mexicana', 'Mineira',
    'Mediterrânea', 'Nordestina', 'Pastéis', 'Peruana', 'Pizza', 'Portuguesa',
    'Sopas e caldos', 'Tailandesa', 'Variada', 'Vegana', 'Vegetariana',
];

/** Shown before the host opens the full list. */
export const POPULAR_CUISINES: readonly string[] = [
    'Brasileira', 'Italiana', 'Japonesa', 'Carnes', 'Árabe', 'Pizza', 'Hambúrguer', 'Frutos do mar', 'Vegetariana', 'Doces e bolos',
];

/** Offered in the feed filters. They have to match what the host picks, letter by letter. */
export const FILTER_CUISINES: readonly string[] = [...POPULAR_CUISINES, 'Mexicana', 'Vegana', 'Variada'];

export const MAX_CUISINES = 5;

export const VIBES = [
    'Família', 'Networking', 'Espiritual', 'Casual', 'Romântico', 'Festa', 'Jantar a dois', 'Negócios',
] as const;

/** Spellings that older versions of the app saved. */
const LEGACY_CUISINES: Record<string, string> = {
    Hamburguer: 'Hambúrguer',
    Pasteis: 'Pastéis',
    'Sopas e Caldos': 'Sopas e caldos',
};

export function currentCuisineNames(cuisines: readonly string[]): string[] {
    return [...new Set(cuisines.map((item) => LEGACY_CUISINES[item] ?? item))];
}

/** The picked options first, then the popular ones that are still available. */
export function suggestedCuisines(selected: readonly string[]): string[] {
    return [...new Set([...selected, ...POPULAR_CUISINES])];
}

/** Every spelling to look for when filtering, so events saved by older versions still show up. */
export function cuisineFilterValues(cuisines: readonly string[]): string[] {
    const legacy = Object.entries(LEGACY_CUISINES).filter(([, current]) => cuisines.includes(current)).map(([old]) => old);
    return [...cuisines, ...legacy];
}

export const DISH_CATEGORIES = [
    { value: 'ENTRADA', label: 'Entrada' },
    { value: 'PRATO_PRINCIPAL', label: 'Prato principal' },
    { value: 'SOBREMESA', label: 'Sobremesa' },
    { value: 'BEBIDA', label: 'Bebida' },
] as const;
