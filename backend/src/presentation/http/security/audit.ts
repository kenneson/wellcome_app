import { FastifyInstance, FastifyRequest } from 'fastify';
import { AuditTrail, outcomeFromStatusCode } from '../../../application/services/AuditTrail';
import type { AuthenticatedUserContext } from '../helpers/auth';

export interface AuditRouteConfig {
    action: string;
    targetType?: string;
    target?: (request: FastifyRequest) => unknown;
    metadata?: (request: FastifyRequest) => Record<string, unknown> | undefined;
}

declare module 'fastify' {
    interface FastifyContextConfig {
        audit?: AuditRouteConfig;
    }

    interface FastifyRequest {
        authContext?: AuthenticatedUserContext;
    }
}

/** Records every request to a route that declares `config.audit`, after the response is sent. */
export function registerAuditTrail(fastify: FastifyInstance, auditTrail: AuditTrail): void {
    fastify.addHook('onResponse', async (request, reply) => {
        const audit = request.routeOptions.config?.audit;
        if (!audit) return;

        const target = audit.target?.(request);
        await auditTrail.record({
            action: audit.action,
            outcome: outcomeFromStatusCode(reply.statusCode),
            actorId: request.authContext?.userId ?? null,
            actorRole: request.authContext?.role ?? null,
            targetType: audit.targetType ?? null,
            targetId: typeof target === 'string' && target ? target.slice(0, 200) : null,
            statusCode: reply.statusCode,
            ip: request.ip,
            requestId: String(request.id),
            metadata: audit.metadata?.(request) ?? {},
        });
    });
}
