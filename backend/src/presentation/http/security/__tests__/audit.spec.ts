import Fastify from 'fastify';
import { AuditTrail } from '../../../../application/services/AuditTrail';
import { registerAuditTrail } from '../audit';
import { registerRateLimit } from '../rateLimit';

describe('registerAuditTrail', () => {
    const record = jest.fn().mockResolvedValue(undefined);
    const build = () => {
        const app = Fastify();
        registerRateLimit(app, [{ match: 'POST /withdrawals', max: 2, windowMs: 60_000 }]);
        registerAuditTrail(app, { record } as unknown as AuditTrail);
        app.post('/withdrawals/:id', {
            config: { audit: {
                action: 'withdrawal.approve', targetType: 'withdrawal',
                target: (req) => (req.params as { id: string }).id,
                metadata: () => ({ amount: 50 }),
            } },
        }, async (req, reply) => {
            if (!req.headers.authorization) return reply.code(401).send();
            req.authContext = { userId: 'admin-1', role: 'ADMIN' };
            return { ok: true };
        });
        app.get('/plain', async () => ({ ok: true }));
        return app;
    };
    const post = (app: ReturnType<typeof build>, headers = {}) => app.inject({ method: 'POST', url: '/withdrawals/w1', headers });

    beforeEach(() => record.mockClear());

    it('records the verified actor, the target and the outcome of each request', async () => {
        const app = build();
        await post(app, { authorization: 'Bearer x' });
        await post(app);
        await post(app, { authorization: 'Bearer x' });
        await app.close();

        expect(record.mock.calls.map(([entry]) => [entry.outcome, entry.actorId])).toEqual([
            ['success', 'admin-1'], ['denied', null], ['rate_limited', null],
        ]);
        expect(record).toHaveBeenNthCalledWith(1, expect.objectContaining({
            action: 'withdrawal.approve', actorRole: 'ADMIN', targetType: 'withdrawal', targetId: 'w1', statusCode: 200, metadata: { amount: 50 },
        }));
    });

    it('ignores routes without audit config', async () => {
        const app = build();
        await app.inject({ method: 'GET', url: '/plain' });
        await app.close();
        expect(record).not.toHaveBeenCalled();
    });
});
