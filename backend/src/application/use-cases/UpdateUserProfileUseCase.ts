import { UserRepository } from '../../domain/repositories/UserRepository';
import { User } from '../../domain/entities/User';
import { PIX_KEY_HOLD_HOURS } from '../../domain/services/PixKeyHoldPolicy';
import { normalizePixKey } from '../../domain/services/PixKeyValidation';
import { NotificationType } from '../../domain/value-objects/NotificationType';
import { SendNotificationUseCase } from './SendNotificationUseCase';

export class UpdateUserProfileUseCase {
    constructor(
        private userRepository: UserRepository,
        private notifications?: Pick<SendNotificationUseCase, 'execute'>
    ) { }

    async execute(id: string, data: Partial<User>): Promise<User> {
        const hasPixKeyUpdate = data.pixKey !== undefined || data.pixKeyType !== undefined;
        if (!hasPixKeyUpdate) return this.userRepository.update(id, data);

        if (!data.pixKey || !data.pixKeyType) {
            throw new Error('Informe a chave Pix e o tipo da chave');
        }

        const pix = normalizePixKey(data.pixKey, data.pixKeyType);
        const current = await this.userRepository.findById(id);
        const replaced = Boolean(current?.pixKey) && current?.pixKey !== pix.key;
        const user = await this.userRepository.update(id, {
            ...data,
            pixKey: pix.key,
            pixKeyType: pix.type,
            ...(replaced ? { pixKeyChangedAt: new Date() } : {}),
        });

        if (replaced) {
            // The new key is already saved and on hold, so a failed notice must not fail the request.
            await this.notifications?.execute(
                id,
                current?.expoPushToken ?? null,
                'Sua chave Pix foi trocada',
                `Saques ficam pausados por ${PIX_KEY_HOLD_HOURS} horas. Se não foi você, troque a chave e a senha e fale com o suporte.`,
                NotificationType.ACCOUNT_SECURITY,
                {}
            ).catch((error) => console.error('Pix key change notice failed', error));
        }
        return user;
    }
}
