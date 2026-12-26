import { createPrivateKey, sign } from 'crypto';
import { AppleSignInGateway } from '../../domain/services/AccountDeletionGateway';

const APPLE_URL = 'https://appleid.apple.com';
const SECRET_LIFETIME_SECONDS = 5 * 60;

type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientId: string };

function configFromEnv(): AppleConfig | null {
    const { APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, APPLE_CLIENT_ID } = process.env;
    if (!APPLE_TEAM_ID || !APPLE_KEY_ID || !APPLE_PRIVATE_KEY) return null;
    return {
        teamId: APPLE_TEAM_ID,
        keyId: APPLE_KEY_ID,
        // Hosting panels usually store the key in one line with \n written out.
        privateKey: APPLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientId: APPLE_CLIENT_ID || 'com.wellcome.app',
    };
}

export class AppleSignInService implements AppleSignInGateway {
    constructor(
        private readonly config: AppleConfig | null = configFromEnv(),
        private readonly request: typeof fetch = fetch
    ) { }

    async revoke(authorizationCode: string): Promise<void> {
        if (!this.config) throw new Error('APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY are required to revoke Apple sign-in');

        const credentials = { client_id: this.config.clientId, client_secret: this.clientSecret(this.config) };
        const tokens = await this.post('/auth/token', {
            ...credentials, code: authorizationCode, grant_type: 'authorization_code',
        }).then((response) => response.json()) as { refresh_token?: string };
        if (!tokens.refresh_token) throw new Error('Apple did not return a refresh token');

        await this.post('/auth/revoke', {
            ...credentials, token: tokens.refresh_token, token_type_hint: 'refresh_token',
        });
    }

    private async post(path: string, form: Record<string, string>): Promise<Response> {
        const response = await this.request(`${APPLE_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams(form).toString(),
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error(`Apple answered ${response.status} on ${path}`);
        return response;
    }

    private clientSecret({ teamId, keyId, privateKey, clientId }: AppleConfig): string {
        const now = Math.floor(Date.now() / 1000);
        const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
        const unsigned = `${encode({ alg: 'ES256', kid: keyId })}.${encode({
            iss: teamId, iat: now, exp: now + SECRET_LIFETIME_SECONDS, aud: APPLE_URL, sub: clientId,
        })}`;
        const signature = sign('sha256', Buffer.from(unsigned), {
            key: createPrivateKey(privateKey), dsaEncoding: 'ieee-p1363',
        });
        return `${unsigned}.${signature.toString('base64url')}`;
    }
}
