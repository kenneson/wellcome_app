import { UserRepository } from '../../domain/repositories/UserRepository';
import { WithdrawalRequest, WithdrawalRequestRepository } from '../../domain/repositories/WithdrawalRequestRepository';
import { pixKeyHoldEndsAt } from '../../domain/services/PixKeyHoldPolicy';
import { normalizePixKey } from '../../domain/services/PixKeyValidation';
import { PaymentRepository } from '../../domain/repositories/PaymentRepository';
import { getMinimumWithdrawalAmount } from '../../domain/services/PaymentEconomics';

/** Message is shown to the user as is. */
export class PixKeyHoldError extends Error {}

export class RequestWithdrawalUseCase {
    constructor(
        private userRepository: UserRepository,
        private withdrawalRequestRepository: WithdrawalRequestRepository,
        private paymentRepository: PaymentRepository
    ) {}

    async execute(userId: string, amount: number): Promise<WithdrawalRequest> {
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error('O valor do saque deve ser maior que zero');
        }
        const normalizedAmount = Number(amount.toFixed(2));
        if (Math.abs(normalizedAmount - amount) >= 0.001) {
            throw new Error('O valor do saque deve ter no maximo duas casas decimais');
        }
        const minimumAmount = getMinimumWithdrawalAmount();
        if (normalizedAmount < minimumAmount) {
            throw new Error(`O valor minimo para saque e R$ ${minimumAmount.toFixed(2).replace('.', ',')}`);
        }

        await this.paymentRepository.releaseMaturedHostFunds(userId);
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new Error('Usuario nao encontrado');
        }

        if (!user.pixKey) {
            throw new Error('Usuario nao possui uma chave PIX cadastrada para realizar o saque');
        }

        if (user.kycStatus !== 'APPROVED') {
            throw new Error('A verificacao de identidade precisa estar aprovada antes do saque');
        }

        const holdEndsAt = pixKeyHoldEndsAt(user.pixKeyChangedAt);
        if (holdEndsAt) {
            const when = holdEndsAt.toLocaleString('pt-BR', {
                timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
            });
            throw new PixKeyHoldError(`Sua chave Pix foi trocada há pouco. Por segurança, o saque será liberado em ${when}.`);
        }

        const pix = normalizePixKey(user.pixKey, user.pixKeyType);

        return this.withdrawalRequestRepository.createWithBalanceReservation({
            userId,
            amount: normalizedAmount,
            pixKey: pix.key,
            pixKeyType: pix.type,
        });
    }
}
