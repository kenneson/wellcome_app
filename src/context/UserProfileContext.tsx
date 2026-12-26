import { createContext, useContext } from 'react';

export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED' | null;

type UserProfileContextType = {
    /** Signed-in user id, or null while browsing without an account. */
    userId: string | null;
    isProfileComplete: boolean | null;
    kycStatus: KycStatus;
    refetchProfile: () => Promise<void>;
};

export const UserProfileContext = createContext<UserProfileContextType>({
    userId: null,
    isProfileComplete: null,
    kycStatus: null,
    refetchProfile: async () => { },
});

export const useUserProfile = () => useContext(UserProfileContext);
