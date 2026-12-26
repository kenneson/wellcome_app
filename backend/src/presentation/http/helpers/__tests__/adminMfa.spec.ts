jest.mock('../../../../infrastructure/database/prismaClient', () => ({
    prisma: { user: { findUnique: jest.fn().mockResolvedValue({ role: 'ADMIN' }) } },
}));
jest.mock('../../../../infrastructure/external/supabaseClient', () => ({
    supabase: { auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'admin-1' } }, error: null }) } },
}));

import { requireAdminUser } from '../auth';

const requestWith = (aal: string) => {
    const claims = Buffer.from(JSON.stringify({ sub: 'admin-1', aal })).toString('base64url');
    return { headers: { authorization: `Bearer header.${claims}.signature` } } as any;
};

describe('second factor for administrators', () => {
    afterEach(() => { delete process.env.ADMIN_REQUIRE_MFA; });

    it('refuses a password-only session once it is required', async () => {
        process.env.ADMIN_REQUIRE_MFA = 'true';
        await expect(requireAdminUser(requestWith('aal1'))).rejects.toThrow('Second factor');
        await expect(requireAdminUser(requestWith('aal2'))).resolves.toMatchObject({ role: 'ADMIN' });
    });

    it('stays off until it is turned on, so nobody is locked out before enrolling', async () => {
        await expect(requireAdminUser(requestWith('aal1'))).resolves.toMatchObject({ role: 'ADMIN' });
    });
});
