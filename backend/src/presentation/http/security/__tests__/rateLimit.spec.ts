import Fastify from 'fastify';
import { DEFAULT_RATE_LIMIT_RULES, InMemoryRateLimiter, registerRateLimit } from '../rateLimit';

describe('InMemoryRateLimiter', () => {
    const rule = { match: 'POST /auth/login', max: 2, windowMs: 1000 };

    it('matches by method and path prefix', () => {
        const limiter = new InMemoryRateLimiter([rule, { match: '/locations', max: 1, windowMs: 1000 }]);
        expect(limiter.findRule('POST', '/auth/login')).toBe(rule);
        expect(limiter.findRule('GET', '/auth/login')).toBeUndefined();
        expect(limiter.findRule('GET', '/locations/suggest')?.match).toBe('/locations');
        expect(limiter.findRule('GET', '/locationsx')).toBeUndefined();
    });

    it('blocks after the limit and resets after the window', () => {
        let now = 0;
        const limiter = new InMemoryRateLimiter([rule], () => now);
        expect(limiter.hit('ip', rule)).toBeNull();
        expect(limiter.hit('ip', rule)).toBeNull();
        expect(limiter.hit('ip', rule)).toBe(1);
        expect(limiter.hit('other-ip', rule)).toBeNull();
        now = 1001;
        expect(limiter.hit('ip', rule)).toBeNull();
    });
});

describe('registerRateLimit', () => {
    it('counts an encoded path against the same limit', async () => {
        const app = Fastify();
        registerRateLimit(app, [{ match: 'POST /auth/login', max: 1, windowMs: 60_000 }]);
        app.post('/auth/login', async () => ({ ok: true }));

        expect((await app.inject({ method: 'POST', url: '/auth/login' })).statusCode).toBe(200);
        expect((await app.inject({ method: 'POST', url: '/auth/%6Cogin' })).statusCode).toBe(429);
        await app.close();
    });

    it('lets a host scan a full queue without using up the booking limit', () => {
        const limiter = new InMemoryRateLimiter(DEFAULT_RATE_LIMIT_RULES);
        expect(limiter.findRule('POST', '/bookings/validate-ticket')).toMatchObject({ max: 120, windowMs: 60_000 });
        expect(limiter.findRule('POST', '/bookings/approve')?.match).toBe('POST /bookings');
        expect(limiter.findRule('POST', '/admin/withdrawals/:id/approve')?.match).toBe('/admin');
    });
});
