export type VenueType = 'CONDO' | 'RENTED' | 'OUTDOOR' | 'HOME';

interface VenueOption {
    value: VenueType;
    label: string;
    description: string;
    icon: string;
    /** Short label guests see before the address is released. */
    badge: string;
    permission: string | null;
}

export const VENUE_OPTIONS: readonly VenueOption[] = [
    {
        value: 'CONDO',
        label: 'Salão ou área do condomínio',
        description: 'Salão de festas, espaço gourmet, churrasqueira ou área comum do prédio.',
        icon: 'business-outline',
        badge: 'Área de condomínio',
        permission: 'Reservei o espaço, e as regras do condomínio permitem este evento, a cobrança e convidados de fora.',
    },
    {
        value: 'RENTED',
        label: 'Espaço alugado ou de parceiro',
        description: 'Salão, ateliê, café, cozinha ou outro local combinado com o responsável.',
        icon: 'key-outline',
        badge: 'Espaço alugado ou parceiro',
        permission: 'Combinei o uso com o responsável pelo espaço, inclusive a cobrança dos convidados.',
    },
    {
        value: 'OUTDOOR',
        label: 'Parque ou área aberta',
        description: 'Só onde esse tipo de encontro é permitido. A regra muda em cada cidade.',
        icon: 'map',
        badge: 'Área aberta',
        permission: 'Consultei as regras do local e tenho a autorização exigida para este evento e para a cobrança.',
    },
    {
        value: 'HOME',
        label: 'Minha casa',
        description: 'Você recebe os convidados onde mora.',
        icon: 'home-outline',
        badge: 'Casa do anfitrião',
        permission: null,
    },
];

export function findVenue(type?: string | null): VenueOption | undefined {
    return VENUE_OPTIONS.find((option) => option.value === type);
}

const COMMON_FACILITIES = [
    'Banheiro disponível',
    'Estacionamento para visitantes', 'Estacionamento rotativo próximo',
    'Próximo a pontos de ônibus ou metrô', 'Rampas de acessibilidade',
    'Espaço para fumantes', 'Segurança privada',
];
const INDOOR_FACILITIES = ['Edifício com elevador', 'Ar condicionado'];
const SHARED_FACILITIES = ['Churrasqueira', 'Mesas e cadeiras'];
const OUTDOOR_FACILITIES = ['Área coberta', 'Alternativa em caso de chuva'];

/** Options that make sense for the place, always keeping what the host had already picked. */
export function facilitiesFor(type: VenueType | null, selected: readonly string[] = []): string[] {
    const options = [
        ...COMMON_FACILITIES,
        ...(type === 'OUTDOOR' ? [] : INDOOR_FACILITIES),
        ...(type === 'HOME' ? [] : SHARED_FACILITIES),
        ...(type === 'OUTDOOR' || type === 'CONDO' ? OUTDOOR_FACILITIES : []),
    ];
    return [...new Set([...options, ...selected])];
}
