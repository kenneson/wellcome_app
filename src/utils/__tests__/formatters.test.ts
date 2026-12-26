import { formatCurrency, formatPrice } from '../formatters';

describe('money', () => {
    it('writes amounts the Brazilian way', () => {
        expect(formatCurrency(0)).toBe('R$ 0,00');
        expect(formatCurrency('1240.5')).toBe('R$ 1.240,50');
        expect(formatCurrency(1234567.891)).toBe('R$ 1.234.567,89');
        expect(formatCurrency(-35)).toBe('-R$ 35,00');
        expect(formatCurrency(null)).toBe('R$ 0,00');
    });

    it('shows free events as free', () => {
        expect(formatPrice(0)).toBe('Grátis');
        expect(formatPrice(1500)).toBe('R$ 1.500,00');
    });
});
