import { generateKeyPairSync, verify } from 'crypto';
import { AppleSignInService } from '../AppleSignInService';

describe('AppleSignInService', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const config = {
        teamId: 'TEAM', keyId: 'KEY', clientId: 'com.example.app',
        privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    };

    it('exchanges the code and revokes the token it receives, with a valid signature', async () => {
        const request = jest.fn()
            .mockResolvedValueOnce({ ok: true, json: async () => ({ refresh_token: 'refresh' }) })
            .mockResolvedValueOnce({ ok: true });

        await new AppleSignInService(config, request as any).revoke('code');

        const [exchangeUrl, exchange] = request.mock.calls[0];
        const [revokeUrl, revoke] = request.mock.calls[1];
        expect(exchangeUrl).toBe('https://appleid.apple.com/auth/token');
        expect(revokeUrl).toBe('https://appleid.apple.com/auth/revoke');
        expect(new URLSearchParams(revoke.body).get('token')).toBe('refresh');

        const [header, claims, signature] = new URLSearchParams(exchange.body).get('client_secret')!.split('.');
        expect(verify('sha256', Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' },
            Buffer.from(signature, 'base64url'))).toBe(true);
        expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({ iss: 'TEAM', sub: 'com.example.app' });
    });

    it('fails loudly when Apple refuses the code', async () => {
        const request = jest.fn().mockResolvedValue({ ok: false, status: 400 });
        await expect(new AppleSignInService(config, request as any).revoke('code')).rejects.toThrow('400');
    });
});
