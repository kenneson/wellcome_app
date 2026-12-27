import { EventCreationState } from '@/entities/event/model/types';
import { defaultEventCreationState } from '../useCreateEvent';
import {
    describeDescriptionLength,
    describePending,
    firstInvalidStep,
    isPristineEvent,
    validateCompleteEvent,
    validateEventStep,
} from '../eventCreationValidation';

jest.mock('@/services/api/EventService', () => ({ eventService: {} }));

function validEvent(): EventCreationState {
    const start = new Date(Date.now() + 48 * 60 * 60 * 1000);
    return {
        eventType: 'Jantar',
        cuisineTypes: ['Brasileira'],
        vibe: [],
        isServedInSequence: true,
        dishes: [{ id: 'dish-1', name: 'Moqueca', description: '', category: 'PRATO_PRINCIPAL' }],
        location: {
            address: 'Rua das Flores, 100, Curitiba - PR',
            city: 'Curitiba',
            state: 'PR',
            neighborhood: 'Centro',
            postalCode: '80000-000',
            latitude: -25.4284,
            longitude: -49.2733,
            confirmed: true,
            venueType: 'CONDO',
            venuePermissionConfirmed: true,
            facilities: [],
            rules: [],
        },
        details: {
            pricePerGuest: '80,00',
            maxGuests: '10',
            date: start,
            endTime: new Date(start.getTime() + 4 * 60 * 60 * 1000),
            registrationDeadline: new Date(start.getTime() - 24 * 60 * 60 * 1000),
            title: 'Jantar brasileiro especial',
            description: 'Uma experiencia gastronomica completa com ingredientes locais e boa companhia.',
            coverImage: 'https://images.example.com/event.jpg',
            accessType: 'OPEN',
            questions: [],
        },
        veganOptions: false,
        substitutions: false,
        menuAlterations: false,
    };
}

describe('event creation validation', () => {
    it('accepts a complete five-step event', () => {
        expect(validateCompleteEvent(validEvent())).toEqual({});
    });

    it('invalidates location after manual address editing', () => {
        const event = validEvent();
        event.location.address = 'Outro endereco';
        event.location.city = '';
        event.location.state = '';
        event.location.latitude = null;
        event.location.longitude = null;
        event.location.confirmed = false;

        expect(validateEventStep(event, 2)).toEqual(expect.objectContaining({
            city: expect.any(String),
            coordinates: expect.any(String),
        }));
    });

    it('rejects past starts and deadlines after the event begins', () => {
        const event = validEvent();
        event.details.date = new Date(Date.now() - 60_000);
        event.details.endTime = new Date(Date.now() + 60_000);
        event.details.registrationDeadline = new Date(Date.now() + 120_000);

        const errors = validateEventStep(event, 3);
        expect(errors.eventDate).toBeDefined();
        expect(errors.reservationDeadline).toBeDefined();
        expect(firstInvalidStep(errors)).toBe(3);
    });

    it('asks for the kind of place and for permission to use it, except at home', () => {
        const event = validEvent();
        event.location.venueType = null;
        expect(validateEventStep(event, 2)).toEqual({ venueType: expect.any(String) });
        expect(firstInvalidStep(validateEventStep(event, 2))).toBe(2);

        event.location.venueType = 'OUTDOOR';
        event.location.venuePermissionConfirmed = false;
        expect(validateEventStep(event, 2)).toEqual({ venuePermissionConfirmed: expect.any(String) });

        event.location.venueType = 'HOME';
        expect(validateEventStep(event, 2)).toEqual({});
    });

    it('routes menu errors back to the second step', () => {
        expect(firstInvalidStep({ 'dishes.0.name': 'Informe o prato' })).toBe(1);
    });
});

describe('description length', () => {
    it('counts down to the minimum and then up to the maximum', () => {
        expect(describeDescriptionLength('')).toBe('mínimo de 30 caracteres');
        expect(describeDescriptionLength('a'.repeat(21) + '   ')).toBe('faltam 9 caracteres');
        expect(describeDescriptionLength('a'.repeat(29))).toBe('falta 1 caractere');
        expect(describeDescriptionLength('a'.repeat(30))).toBe('30/1500');
    });

    it('tells next to the button how much is missing when it is the only problem', () => {
        const event = validEvent();
        event.details.description = 'a'.repeat(21);
        expect(describePending(validateEventStep(event, 0))).toBe('Escreva um pouco mais: faltam 9 caracteres');
    });
});

describe('draft helpers', () => {
    it('treats an untouched form as pristine and anything typed as a draft', () => {
        expect(isPristineEvent(defaultEventCreationState)).toBe(true);
        const { details } = defaultEventCreationState;
        expect(isPristineEvent({ ...defaultEventCreationState, details: { ...details, title: 'J' } })).toBe(false);
        expect(isPristineEvent({ ...defaultEventCreationState, details: { ...details, maxGuests: '12' } })).toBe(false);
        expect(isPristineEvent(validEvent())).toBe(false);
    });

    it('names what is missing, or counts it when the list is long', () => {
        expect(describePending({})).toBe('');
        expect(describePending({ eventDate: 'x', price: 'x' })).toBe('Confira: data e valor');
        expect(describePending({ 'dishes.0.name': 'x', 'dishes.2.name': 'x' })).toBe('Confira: nome do prato');
        expect(describePending(validateEventStep(defaultEventCreationState, 0))).toBe('Faltam 5 informações nesta etapa');
    });
});
