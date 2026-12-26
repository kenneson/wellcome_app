/**
 * First filter for what people write in the app. It only refuses unambiguous slurs, threats and
 * sexual services; everything else depends on reports, so ordinary conversation is never blocked.
 */
const FORBIDDEN = [
    // Slurs
    'viado', 'viadinho', 'bicha louca', 'sapatao', 'traveco', 'crioulo', 'macaco preto', 'preto fedido', 'negro fedido',
    'nordestino burro', 'retardado mental', 'judeu imundo', 'nazista com orgulho', 'heil hitler',
    // Insults
    'filho da puta', 'filha da puta', 'fdp', 'vai tomar no cu', 'vtnc', 'vai se foder', 'vai se fuder', 'arrombado', 'arrombada',
    'vagabunda', 'piranha safada', 'putinha',
    // Threats
    'vou te matar', 'vou matar voce', 'vou te estuprar', 'vou te bater',
    // Sexual services and abuse
    'programa sexual', 'garota de programa', 'garoto de programa', 'sexo pago', 'nudes', 'pornografia infantil', 'novinha pelada', 'suruba',
];

export const CONTENT_NOT_ALLOWED_MESSAGE =
    'Este texto tem palavras que não são permitidas no Wellcome. Reescreva e tente novamente.';

function normalize(text: string): string {
    return ` ${text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()} `;
}

export function hasForbiddenContent(value: unknown): boolean {
    if (typeof value === 'string') {
        const text = normalize(value);
        return FORBIDDEN.some((term) => text.includes(` ${term} `));
    }
    if (Array.isArray(value)) return value.some(hasForbiddenContent);
    if (value && typeof value === 'object') return Object.values(value).some(hasForbiddenContent);
    return false;
}
