import { FastifyInstance } from 'fastify';
import { CONTENT_NOT_ALLOWED_MESSAGE, hasForbiddenContent } from '../../../domain/services/ContentPolicy';

/** Routes whose text other people will read. Published drafts are checked when the event is created. */
const PUBLIC_TEXT_ROUTES = new Set([
    'POST /events',
    'PUT /events/:id',
    'PUT /users/:id',
    'POST /reviews',
    'POST /bookings',
    'POST /conversations/:id/messages',
]);

export function registerContentFilter(fastify: FastifyInstance) {
    fastify.addHook('preHandler', async (request, reply) => {
        const route = `${request.method} ${request.routeOptions.url}`;
        if (PUBLIC_TEXT_ROUTES.has(route) && hasForbiddenContent(request.body)) {
            return reply.code(400).send({ message: CONTENT_NOT_ALLOWED_MESSAGE });
        }
    });
}
