import { getCapitals, matchMunicipality, searchMunicipalities } from '../municipalities';

describe('municipalities', () => {
    it('finds a city without accents and with or without the state', () => {
        expect(searchMunicipalities('florianopolis')[0].fullName).toBe('Florianópolis - SC');
        expect(searchMunicipalities('São José - SC')[0].fullName).toBe('São José - SC');
    });

    it('puts capitals first and names that only contain the text last', () => {
        expect(searchMunicipalities('sao')[0].name).toBe('São Paulo');
        const names = searchMunicipalities('camboriu').map((city) => city.name);
        expect(names).toEqual(['Camboriú', 'Balneário Camboriú']);
    });

    it('returns nothing for empty or unknown text', () => {
        expect(searchMunicipalities('  ')).toEqual([]);
        expect(searchMunicipalities('xyzxyz')).toEqual([]);
    });

    it('matches the city saved with an event, using the state only for repeated names', () => {
        expect(matchMunicipality('Balneário Camboriú', 'Sul')?.stateAbbr).toBe('SC');
        expect(matchMunicipality('Bom Jesus', 'PI')?.stateAbbr).toBe('PI');
        expect(matchMunicipality('Bom Jesus', 'Sul')).toBeUndefined();
        expect(matchMunicipality(null)).toBeUndefined();
    });

    it('has the coordinates of every capital', () => {
        const capitals = getCapitals(27);
        expect(new Set(capitals.map((city) => city.stateAbbr)).size).toBe(27);
        expect(capitals.every((city) => Number.isFinite(city.lat) && Number.isFinite(city.lon))).toBe(true);
    });
});
