import { useUserProfile } from '@/context/UserProfileContext';
import { userService } from '@/services/api/UserService';
import { useQuery } from '@tanstack/react-query';

/** Signed-in user id, or null while browsing without an account. */
export function useSessionUserId() {
    return useUserProfile().userId;
}

/**
 * Private profile of the signed-in user. Shares the `['profile', id]` cache
 * across tabs so switching between them doesn't refetch.
 */
export function useMyProfile() {
    const userId = useSessionUserId();
    const query = useQuery({
        queryKey: ['profile', userId],
        queryFn: () => userService.getProfile(userId!),
        enabled: !!userId,
    });

    return { userId, ...query };
}
