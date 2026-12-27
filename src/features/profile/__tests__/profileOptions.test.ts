import { DIETARY_OPTIONS, LANGUAGE_OPTIONS, describeLookingFor, formatProfilePhone, normalizeList, toggleItem } from '../profileOptions';

describe('profile options', () => {
    it('matches saved text to the options and keeps what is not listed', () => {
        expect(normalizeList(['português', ' ingles ', 'guarani', 'Português', ''], LANGUAGE_OPTIONS))
            .toEqual(['Português', 'Inglês', 'Guarani']);
    });

    it('reads "Nenhuma" and a missing list as no restriction', () => {
        expect(normalizeList(['Nenhuma'], DIETARY_OPTIONS)).toEqual([]);
        expect(normalizeList(null, DIETARY_OPTIONS)).toEqual([]);
    });

    it('adds and removes an item', () => {
        expect(toggleItem(['Vegano'], 'Ovo')).toEqual(['Vegano', 'Ovo']);
        expect(toggleItem(['Vegano', 'Ovo'], 'Vegano')).toEqual(['Ovo']);
    });

    it('never shows the stored code of what the person is looking for', () => {
        expect(describeLookingFor('ambos')).toBe('Participar e receber em eventos');
        expect(describeLookingFor('Conhecer gente nova')).toBe('Conhecer gente nova');
    });

    it('keeps the whole phone number when it has the country code', () => {
        expect(formatProfilePhone('+55 (11) 99999-9999')).toBe('(11) 99999-9999');
        expect(formatProfilePhone('11999999999')).toBe('(11) 99999-9999');
    });
});
