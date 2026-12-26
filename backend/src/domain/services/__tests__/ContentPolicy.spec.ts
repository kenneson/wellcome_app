import { hasForbiddenContent } from '../ContentPolicy';

describe('hasForbiddenContent', () => {
    it.each(['Seu ARROMBADO', 'vou te mátar', 'filho-da-puta!', 'Garota de programa'])('refuses "%s"', (text) => {
        expect(hasForbiddenContent(text)).toBe(true);
    });

    it.each([
        'Moqueca de pintado com pirão', 'Piranha frita do Pantanal', 'Bolo nude de chocolate',
        'Se mata a fome com esse prato', 'Programa de culinária', 'Galinha caipira', 'Cuca de banana',
    ])('allows "%s"', (text) => {
        expect(hasForbiddenContent(text)).toBe(false);
    });

    it('looks inside nested answers and dishes', () => {
        expect(hasForbiddenContent({ dishes: [{ name: 'Sopa', description: 'fdp' }] })).toBe(true);
        expect(hasForbiddenContent({ price: 10, dishes: null })).toBe(false);
    });
});
