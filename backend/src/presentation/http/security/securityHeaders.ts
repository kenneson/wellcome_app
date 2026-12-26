import { FastifyInstance } from 'fastify';

/** The API only answers JSON, so browsers may refuse to frame, sniff or cache it. */
export function registerSecurityHeaders(app: FastifyInstance) {
    app.addHook('onRequest', async (request, reply) => {
        reply.header('X-Content-Type-Options', 'nosniff');
        reply.header('X-Frame-Options', 'DENY');
        reply.header('Referrer-Policy', 'no-referrer');
        reply.header('Strict-Transport-Security', 'max-age=31536000');
        if (request.headers.authorization) reply.header('Cache-Control', 'no-store');
    });
}
