import rows from '@/shared/data/municipalities.json';

export interface Municipality {
    /** IBGE code. */
    id: number;
    name: string;
    state: string;
    stateAbbr: string;
    fullName: string; // "Cidade - UF"
    lat: number;
    lon: number;
}

const STATE_NAMES: Record<string, string> = {
    AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
    ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
    PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
    RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
    SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};

/** State capitals, largest first. They come before other cities that match the same text. */
const CAPITAL_IDS = [
    3550308, 3304557, 5300108, 2304400, 2927408, 3106200, 1302603, 4106902, 2611606, 5208707, 4314902, 1501402, 2111300,
    2704302, 5002704, 2211001, 2507507, 2408102, 5103403, 2800308, 4205407, 1100205, 1600303, 1400100, 1200401, 3205309, 1721000,
];

const normalize = (value: string) => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

type Entry = { city: Municipality; name: string; full: string };

let entries: Entry[] | null = null;

function loadEntries(): Entry[] {
    entries ??= (rows as [number, string, string, number, number][]).map(([id, name, stateAbbr, lat, lon]) => {
        const state = STATE_NAMES[stateAbbr] ?? stateAbbr;
        return {
            city: { id, name, state, stateAbbr, fullName: `${name} - ${stateAbbr}`, lat, lon },
            name: normalize(name),
            full: normalize(`${name} ${stateAbbr} ${state}`),
        };
    });
    return entries;
}

export function getMunicipality(id: number): Municipality | undefined {
    return loadEntries().find((entry) => entry.city.id === id)?.city;
}

export function getCapitals(limit: number): Municipality[] {
    return CAPITAL_IDS.slice(0, limit).flatMap((id) => getMunicipality(id) ?? []);
}

/** Finds cities by name, with or without accents and state. The best matches come first. */
export function searchMunicipalities(query: string, limit = 20): Municipality[] {
    const text = normalize(query);
    if (!text) return [];

    const rank = ({ city, name, full }: Entry) => {
        if (name === text) return 0;
        if (name.startsWith(text) || full.startsWith(text)) return CAPITAL_IDS.includes(city.id) ? 1 : 2;
        if (name.includes(` ${text}`)) return 3;
        return text.length > 2 && name.includes(text) ? 4 : -1;
    };

    return loadEntries()
        .map((entry) => ({ city: entry.city, rank: rank(entry) }))
        .filter((match) => match.rank >= 0)
        .sort((a, b) => a.rank - b.rank || (a.rank === 1 ? CAPITAL_IDS.indexOf(a.city.id) - CAPITAL_IDS.indexOf(b.city.id) : 0))
        .slice(0, limit)
        .map((match) => match.city);
}

/**
 * City written by a person or saved with an event. Older events have the region in place of
 * the state, so the state only decides between cities with the same name.
 */
export function matchMunicipality(name?: string | null, state?: string | null): Municipality | undefined {
    const text = normalize(name ?? '');
    if (!text) return undefined;
    const found = loadEntries().filter((entry) => entry.name === text);
    if (found.length <= 1) return found[0]?.city;
    const stateText = normalize(state ?? '');
    return found.find(({ city }) => stateText && [city.stateAbbr, city.state].some((value) => normalize(value) === stateText))?.city;
}
