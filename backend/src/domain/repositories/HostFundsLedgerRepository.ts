export interface BalanceInvariantViolation {
    userId: string;
    kind: 'pending_balance_mismatch' | 'wallet_ledger_mismatch';
    actual: number;
    expected: number;
}

export interface HostFundsLedgerRepository {
    /** Hosts that have at least one payment releaseMaturedHostFunds can release now. */
    listHostsWithMaturedFunds(now: Date, limit: number): Promise<string[]>;
    /** Held payments still unreleased long after their window, allowing for the card settlement time. */
    countStalledReleases(now: Date): Promise<number>;
    findBalanceInvariantViolations(limit: number): Promise<BalanceInvariantViolation[]>;
}
