import { Role } from '@prisma/client';
import { FastifyRequest } from 'fastify';
import { prisma } from '../../../infrastructure/database/prismaClient';
import { supabase } from '../../../infrastructure/external/supabaseClient';

export class UnauthorizedRequestError extends Error {
    constructor(message: string = 'Missing or invalid bearer token') {
        super(message);
        this.name = 'UnauthorizedRequestError';
    }
}

export class ForbiddenRequestError extends Error {
    constructor(message: string = 'You do not have permission to perform this action') {
        super(message);
        this.name = 'ForbiddenRequestError';
    }
}

/** Extends the 401 error so every controller already answers it, with a message the person can read. */
export class AccountSuspendedError extends UnauthorizedRequestError {
    constructor() {
        super('Sua conta está suspensa. Fale com o suporte para saber mais.');
        this.name = 'AccountSuspendedError';
    }
}

export interface AuthenticatedUserContext {
    userId: string;
    role: Role;
    /** An administrator signed in without the second factor, so treated as a regular user. */
    secondFactorMissing?: boolean;
}

/** Only read after Supabase accepted the token, so the claims can be trusted. */
function hasSecondFactor(accessToken: string): boolean {
    try {
        return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString()).aal === 'aal2';
    } catch {
        return false;
    }
}

async function resolveAuthenticatedUserContext(accessToken: string, allowSuspended: boolean): Promise<AuthenticatedUserContext> {
    const { data, error } = await supabase.auth.getUser(accessToken);

    if (error || !data.user?.id) {
        throw new UnauthorizedRequestError('Session expired or invalid');
    }

    const profile = await prisma.user.findUnique({
        where: { id: data.user.id },
        select: { role: true, suspendedAt: true },
    });

    if (!profile) {
        throw new UnauthorizedRequestError('User profile not found');
    }

    if (profile.suspendedAt && !allowSuspended) throw new AccountSuspendedError();

    if (profile.role === Role.ADMIN && process.env.ADMIN_REQUIRE_MFA === 'true' && !hasSecondFactor(accessToken)) {
        return { userId: data.user.id, role: Role.USER, secondFactorMissing: true };
    }

    return {
        userId: data.user.id,
        role: profile.role,
    };
}

function getBearerToken(request: FastifyRequest): string {
    const authorizationHeader = request.headers.authorization;

    if (!authorizationHeader?.startsWith('Bearer ')) {
        throw new UnauthorizedRequestError();
    }

    const accessToken = authorizationHeader.slice(7).trim();

    if (!accessToken) {
        throw new UnauthorizedRequestError();
    }

    return accessToken;
}

export async function getAuthenticatedUserContext(
    request: FastifyRequest,
    { allowSuspended = false }: { allowSuspended?: boolean } = {}
): Promise<AuthenticatedUserContext> {
    const context = await resolveAuthenticatedUserContext(getBearerToken(request), allowSuspended);
    // Lets the audit trail attribute the request to the verified user.
    request.authContext = context;
    return context;
}

export async function getAuthenticatedUserId(request: FastifyRequest): Promise<string> {
    const context = await getAuthenticatedUserContext(request);

    return context.userId;
}

export async function getOptionalAuthenticatedUserContext(request: FastifyRequest): Promise<AuthenticatedUserContext | null> {
    const authorizationHeader = request.headers.authorization;

    if (!authorizationHeader) {
        return null;
    }

    return getAuthenticatedUserContext(request);
}

export async function requireAdminUser(request: FastifyRequest): Promise<AuthenticatedUserContext> {
    const context = await getAuthenticatedUserContext(request);

    if (context.secondFactorMissing) {
        throw new ForbiddenRequestError('Second factor is required');
    }
    if (context.role !== Role.ADMIN) {
        throw new ForbiddenRequestError('Admin access is required');
    }

    return context;
}
