import { EventCreationState } from '@/entities/event/model/types';
import { findVenue } from '@/entities/event/model/venue';
import { INVALID_EVENT_PRICE_MESSAGE, isValidEventPrice, parseEventPrice } from '@/shared/config/payments';

export const MIN_DESCRIPTION = 30;
export const MAX_GUESTS = 1000;
export const DEFAULT_GUESTS = '8';

export type EventCreationFieldErrors = Record<string, string>;

/** Counts down to the minimum length, then up to the maximum. */
export function describeDescriptionLength(description: string): string {
    const missing = MIN_DESCRIPTION - description.trim().length;
    if (missing === MIN_DESCRIPTION) return `mínimo de ${MIN_DESCRIPTION} caracteres`;
    if (missing > 0) return missing === 1 ? 'falta 1 caractere' : `faltam ${missing} caracteres`;
    return `${description.length}/1500`;
}

export function validateVenue(data: EventCreationState): EventCreationFieldErrors {
    const venue = findVenue(data.location.venueType);
    if (!venue) return { venueType: 'Escolha o tipo de lugar' };
    if (venue.permission && !data.location.venuePermissionConfirmed) {
        return { venuePermissionConfirmed: 'Confirme que você tem permissão para usar este lugar' };
    }
    return {};
}

export function validateEventStep(data: EventCreationState, step: number): EventCreationFieldErrors {
    const errors: EventCreationFieldErrors = {};

    if (step === 0 || step === 4) {
        if (data.details.title.trim().length < 5) errors.title = 'Use um título com pelo menos 5 caracteres';
        if (data.details.description.trim().length < MIN_DESCRIPTION) errors.description = `Escreva um pouco mais: ${describeDescriptionLength(data.details.description)}`;
        if (!data.details.coverImage) errors.coverImageUrl = 'Adicione uma foto de capa';
        if (!data.eventType) errors.eventType = 'Selecione o tipo do evento';
        if (data.cuisineTypes.length === 0) errors.cuisineTypes = 'Selecione ao menos uma culinária';
        if (data.cuisineTypes.length > 5) errors.cuisineTypes = 'Selecione no máximo cinco culinárias';
    }

    if (step === 1 || step === 4) {
        if (data.dishes.length === 0) errors.dishes = 'Adicione ao menos um prato';
        data.dishes.forEach((dish, index) => {
            if (dish.name.trim().length < 2) errors[`dishes.${index}.name`] = 'Informe o nome do prato';
            if (!dish.category) errors[`dishes.${index}.category`] = 'Selecione a categoria';
        });
    }

    if (step === 2 || step === 4) {
        Object.assign(errors, validateVenue(data));
        if (!data.location.address.trim()) errors.location = 'Busque o endereço do evento';
        else if (!data.location.city.trim() || !data.location.state.trim()) errors.city = 'Confirme cidade e estado';
        if (!errors.location && (data.location.latitude === null || data.location.longitude === null || !data.location.confirmed)) {
            errors.coordinates = 'Confira o ponto no mapa e confirme';
        }
    }

    if (step === 3 || step === 4) {
        const now = Date.now();
        const start = data.details.date?.getTime() ?? 0;
        const end = data.details.endTime?.getTime() ?? 0;
        const deadline = data.details.registrationDeadline?.getTime() ?? null;
        const guests = Number(data.details.maxGuests);
        const price = parseEventPrice(data.details.pricePerGuest);

        if (!start) errors.eventDate = 'Escolha a data do evento';
        else if (start <= now) errors.eventDate = 'Escolha uma data e hora que ainda não passaram';
        if (start && (!end || end <= start)) errors.endTime = 'O término deve ser posterior ao início';
        if (deadline !== null && (deadline <= now || deadline >= start)) {
            errors.reservationDeadline = 'O prazo precisa ser depois de agora e antes do início do evento';
        }
        if (!Number.isInteger(guests) || guests < 1) errors.maxGuests = 'Informe quantas pessoas você vai receber';
        else if (guests > MAX_GUESTS) errors.maxGuests = `Use no máximo ${MAX_GUESTS.toLocaleString('pt-BR')} vagas`;
        if (Number.isNaN(price)) errors.price = 'Informe o valor ou marque evento gratuito';
        else if (!isValidEventPrice(price)) errors.price = INVALID_EVENT_PRICE_MESSAGE;
    }

    return errors;
}

export function validateCompleteEvent(data: EventCreationState): EventCreationFieldErrors {
    return [0, 1, 2, 3].reduce(
        (all, step) => ({ ...all, ...validateEventStep(data, step) }),
        {} as EventCreationFieldErrors,
    );
}

export function firstInvalidStep(errors: EventCreationFieldErrors): number {
    const keys = Object.keys(errors);
    if (keys.some((key) => ['title', 'description', 'coverImageUrl', 'eventType', 'cuisineTypes'].includes(key))) return 0;
    if (keys.some((key) => key === 'dishes' || key.startsWith('dishes.'))) return 1;
    if (keys.some((key) => ['venueType', 'venuePermissionConfirmed', 'location', 'city', 'state', 'coordinates', 'latitude', 'longitude'].includes(key))) return 2;
    if (keys.some((key) => ['eventDate', 'endTime', 'reservationDeadline', 'maxGuests', 'price'].includes(key))) return 3;
    return 4;
}

/** True while the host has not filled in anything worth keeping. */
export function isPristineEvent({ details, location, ...event }: EventCreationState): boolean {
    return !event.eventType
        && event.cuisineTypes.length === 0
        && event.vibe.length === 0
        && event.dishes.every((dish) => !dish.name.trim() && !dish.description.trim() && !dish.category)
        && !location.venueType
        && !location.address.trim()
        && !details.title.trim()
        && !details.description.trim()
        && !details.coverImage
        && !details.date
        && (!details.maxGuests || details.maxGuests === DEFAULT_GUESTS)
        && !details.pricePerGuest
        && details.questions.length === 0;
}

const FIELD_NAMES: Record<string, string> = {
    coverImageUrl: 'foto de capa',
    title: 'título',
    description: 'descrição',
    eventType: 'tipo de evento',
    cuisineTypes: 'culinária',
    dishes: 'um prato',
    venueType: 'tipo de lugar',
    venuePermissionConfirmed: 'autorização para usar o lugar',
    location: 'endereço',
    city: 'cidade e estado',
    coordinates: 'ponto no mapa',
    eventDate: 'data',
    endTime: 'horário de término',
    maxGuests: 'vagas',
    price: 'valor',
    reservationDeadline: 'prazo para inscrições',
};

/** Short list of what still needs attention, for the message next to the main button. */
export function describePending(errors: EventCreationFieldErrors): string {
    const messages = Object.values(errors);
    // With a single problem there is room to say exactly how to fix it.
    if (messages.length === 1) return messages[0];
    const names = Object.keys(errors).map((key) => {
        const dishField = /^dishes\.\d+\.(name|category)$/.exec(key)?.[1];
        if (dishField) return dishField === 'name' ? 'nome do prato' : 'categoria do prato';
        return FIELD_NAMES[key] ?? '';
    });
    const unique = [...new Set(names)].filter(Boolean);
    if (unique.length === 0) return '';
    if (unique.length > 3) return `Faltam ${unique.length} informações nesta etapa`;
    const list = unique.length === 1 ? unique[0] : `${unique.slice(0, -1).join(', ')} e ${unique[unique.length - 1]}`;
    return `Confira: ${list}`;
}
