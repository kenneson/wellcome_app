jest.mock('../../../../infrastructure/database/prismaClient', () => ({
    prisma: { user: { findUnique: jest.fn().mockResolvedValue({ role: 'USER', suspendedAt: new Date() }) } },
}));
jest.mock('../../../../infrastructure/external/supabaseClient', () => ({
    supabase: { auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }) } },
}));

import { AccountSuspendedError, getAuthenticatedUserContext, getAuthenticatedUserId } from '../auth';

const request = { headers: { authorization: 'Bearer token' } } as any;

describe('suspended accounts', () => {
    it('can do nothing in the app', async () => {
        await expect(getAuthenticatedUserId(request)).rejects.toBeInstanceOf(AccountSuspendedError);
    });

    it('can still delete the account', async () => {
        await expect(getAuthenticatedUserContext(request, { allowSuspended: true })).resolves.toMatchObject({ userId: 'u1' });
    });
});
