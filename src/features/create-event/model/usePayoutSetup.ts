import { KycStatus, useUserProfile } from '@/context/UserProfileContext';
import { userService } from '@/services/api/UserService';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

type PayoutSetup = { hasPixKey: boolean; kycStatus: KycStatus };

/**
 * What the host still has to set up to receive payments. Checked again every time the
 * screen shows up, since the host leaves it to fill in the Pix key and the documents.
 * Stays null when it cannot be checked: the server has the last word when publishing.
 */
export function usePayoutSetup(): PayoutSetup | null {
    const { userId } = useUserProfile();
    const [setup, setSetup] = useState<PayoutSetup | null>(null);

    useFocusEffect(useCallback(() => {
        if (!userId) return;
        let active = true;
        userService.getProfile(userId)
            .then((profile) => {
                if (active) setSetup({ hasPixKey: !!profile.pixKey, kycStatus: (profile.kycStatus as KycStatus) ?? 'NOT_SUBMITTED' });
            })
            .catch(() => undefined);
        return () => { active = false; };
    }, [userId]));

    return setup;
}
