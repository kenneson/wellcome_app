export interface AccountDeletionGateway {
    deleteOwnedStorageObjects(userId: string): Promise<void>;
    deleteAuthUser(userId: string): Promise<void>;
}

/** Ends the link between the person's Apple account and the app, as Apple requires on deletion. */
export interface AppleSignInGateway {
    revoke(authorizationCode: string): Promise<void>;
}
