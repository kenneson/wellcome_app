import { UserRepository } from '../../domain/repositories/UserRepository';
import { AccountDeletionGateway, AppleSignInGateway } from '../../domain/services/AccountDeletionGateway';

export class DeleteUserAccountBlockedError extends Error {
    constructor(public readonly blockers: string[]) {
        super(blockers[0] || 'Account deletion is blocked');
        this.name = 'DeleteUserAccountBlockedError';
    }
}

export class DeleteUserAccountUseCase {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly accountDeletionGateway: AccountDeletionGateway,
        private readonly appleSignIn?: AppleSignInGateway
    ) { }

    async execute(userId: string, appleAuthorizationCode?: string): Promise<void> {
        const user = await this.userRepository.findById(userId);

        if (!user) {
            throw new Error('User not found');
        }

        const blockers = await this.userRepository.getAccountDeletionBlockers(userId);

        if (blockers.length > 0) {
            throw new DeleteUserAccountBlockedError(blockers);
        }

        if (appleAuthorizationCode) {
            // The person's right to delete the account doesn't depend on Apple answering.
            await this.appleSignIn?.revoke(appleAuthorizationCode)
                .catch((error) => console.error('Apple sign-in revocation failed', error));
        }

        await this.accountDeletionGateway.deleteOwnedStorageObjects(userId);
        await this.userRepository.deleteAccount(userId);
        await this.accountDeletionGateway.deleteAuthUser(userId);
    }
}
