import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Session } from '@supabase/supabase-js';
import { Stack, usePathname, useRouter, useSegments, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import 'react-native-reanimated';
import './global.css';


import { AppConnectionScreen } from '@/components/ui/AppConnectionScreen';
import { signOutOfDevice } from '@/features/auth/signOut';
import { AppLoadingScreen } from '@/components/ui/AppLoadingScreen';
import { ProfileNotFoundError, userService } from '@/services/api/UserService';
import { supabase } from '@/shared/lib/supabase';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KycStatus, UserProfileContext } from '@/context/UserProfileContext';
import { usePushNotifications } from '@/shared/hooks/usePushNotifications';
import { queryClient } from '@/shared/lib/react-query';
import { GluestackUIProvider } from '@/shared/ui/gluestack-ui-provider';
import { QueryClientProvider } from '@tanstack/react-query';
import { goHome, resetToLogin, takePendingReturn } from '@/shared/lib/navigation';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {

  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState(false);
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();

  const [isProfileComplete, setIsProfileComplete] = useState<boolean | null>(null);
  const [kycStatus, setKycStatus] = useState<KycStatus>(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const activeUserId = useRef<string | null>(null);
  const userId = session?.user?.id ?? null;

  usePushNotifications(userId ?? undefined);

  // 1. Handle Session
  useEffect(() => {
    const applySession = (next: Session | null) => {
      const nextUserId = next?.user?.id ?? null;
      // A token refresh keeps the same person, so the screens stay as they are.
      if (activeUserId.current !== nextUserId) {
        if (activeUserId.current) queryClient.clear();
        activeUserId.current = nextUserId;
        setIsProfileComplete(null);
        setKycStatus(null);
        setProfileFailed(false);
      }
      setSession(next);
    };

    supabase.auth.getSession()
      .then(({ data: { session } }) => applySession(session))
      .catch(() => applySession(null))
      .finally(() => setInitialized(true));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));

    return () => subscription.unsubscribe();
  }, []);

  // 2. Load the profile once per person, and again when a screen asks for it
  const refetchProfile = useCallback(async () => {
    if (!userId) return;
    setProfileFailed(false);

    try {
      const profile = await userService.getProfile(userId);
      if (activeUserId.current !== userId) return;
      setIsProfileComplete(!!(profile.fullName && profile.occupation && profile.city && profile.neighborhood));
      setKycStatus(profile.kycStatus as KycStatus || 'NOT_SUBMITTED');
    } catch (error) {
      if (activeUserId.current !== userId) return;
      if (error instanceof ProfileNotFoundError) setIsProfileComplete(false);
      // No connection says nothing about the profile: never send someone back to the first steps for it.
      else setProfileFailed(true);
    }
  }, [userId]);

  useEffect(() => {
    void refetchProfile();
  }, [refetchProfile]);

  // 3. Handle Navigation Protection
  const path = segments as string[];
  const currentSegment: string | undefined = path[0];
  const inAuthGroup = currentSegment === 'auth';
  // Events can be seen without an account; each action inside them asks for one.
  const isPublicRoute = !currentSegment
    || currentSegment === '(tabs)'
    || currentSegment === 'legal'
    || (currentSegment === 'events' && path[1] === '[id]' && path.length === 2);

  useEffect(() => {
    if (!initialized) return;

    if (!session) {
      if (!inAuthGroup && !isPublicRoute) resetToLogin(pathname as Href);
      return;
    }

    if (inAuthGroup) {
      goHome();
      return;
    }

    if (isProfileComplete === false) {
      if (currentSegment !== 'welcome') router.replace('/welcome');
      return;
    }

    // KYC is required only for financial host actions, not general app access.
    if (isProfileComplete === true) {
      if (currentSegment === 'welcome') {
        goHome();
        return;
      }
      const returnTo = takePendingReturn();
      if (returnTo) router.navigate(returnTo);
    }
  }, [currentSegment, initialized, session, isProfileComplete, inAuthGroup, isPublicRoute, pathname, router]);

  if (session && isProfileComplete === null && profileFailed) {
    return <AppConnectionScreen onRetry={refetchProfile} onSignOut={() => void signOutOfDevice(session.user.id)} />;
  }

  if (
    !initialized ||
    (session && isProfileComplete === null) ||
    (!session && !inAuthGroup && !isPublicRoute) ||
    (session && inAuthGroup)
  ) {
    return <AppLoadingScreen />;
  }

  const isEventDetails = currentSegment === 'events' && path[1] === '[id]';

  return (
    <GluestackUIProvider mode="light">
      <QueryClientProvider client={queryClient}>
        <UserProfileContext.Provider value={{ userId, isProfileComplete, kycStatus, refetchProfile }}>
          <ThemeProvider value={DefaultTheme}>
            <View style={{ flex: 1, backgroundColor: '#FF8C42' }}>
            {!isEventDetails && (
              <>
                <StatusBar style="light" />
                <View style={{ height: insets.top, backgroundColor: '#FF8C42', width: '100%', position: 'absolute', top: 0, zIndex: 1000, pointerEvents: 'none' }} />
              </>
            )}
            {isEventDetails && <StatusBar style="light" />}
            <View style={{ flex: 1, backgroundColor: '#fff' }}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="auth" options={{ headerShown: false }} />
                <Stack.Screen name="profile/edit" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="profile/my-events" options={{ headerShown: false }} />
                <Stack.Screen name="profile/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="notifications/index" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="messages" options={{ headerShown: false }} />
                <Stack.Screen
                  name="welcome"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'fade',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="kyc"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'fade',
                    headerShown: false,
                  }}
                />
                <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
                <Stack.Screen name="events/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="events/create" options={{ headerShown: false }} />
                <Stack.Screen name="legal/[document]" options={{ headerShown: false }} />
              </Stack>
            </View>
            </View>
          </ThemeProvider>
        </UserProfileContext.Provider>
      </QueryClientProvider>
    </GluestackUIProvider>
  );
}
