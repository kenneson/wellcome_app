import { CUISINE_TYPES, cuisineFilterValues, currentCuisineNames, FILTER_CUISINES } from '../options';

describe('cuisine options', () => {
    it('only filters by cuisines a host can pick', () => {
        expect(FILTER_CUISINES.filter((item) => !CUISINE_TYPES.includes(item))).toEqual([]);
    });

    it('reads old spellings and still finds the events saved with them', () => {
        expect(currentCuisineNames(['Hamburguer', 'Hambúrguer'])).toEqual(['Hambúrguer']);
        expect(cuisineFilterValues(['Hambúrguer'])).toEqual(['Hambúrguer', 'Hamburguer']);
        expect(cuisineFilterValues(['Italiana'])).toEqual(['Italiana']);
    });
});
