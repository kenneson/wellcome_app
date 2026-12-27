import { useState, useEffect, useRef } from 'react';
import * as Device from 'expo-device';
import type * as NotificationsModule from 'expo-notifications';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { userService } from '@/services/api/UserService';
import { useRouter } from 'expo-router';
import { Palette } from '@/shared/constants/theme';

// Since SDK 53, merely importing expo-notifications throws in Expo Go on Android,
// so load it only where it works (development/production builds, iOS Expo Go).
const pushUnsupported = Platform.OS === 'android'
    && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: typeof NotificationsModule | null = pushUnsupported ? null : require('expo-notifications');

// Configure notification behavior
Notifications?.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

async function registerForPushNotificationsAsync() {
    if (!Notifications) return null;
    if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('default', {
            name: 'Avisos do Wellcome',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: Palette.orange,
        });
    }

    if (!Device.isDevice) {
        // Only real devices can handle push notifications
        // But we fail silently or log to avoid breaking app in simulator
        console.log('Must use physical device for Push Notifications');
        return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        return;
    }

    // Get the token
    // Check for projectId in case it's needed (common in Managed Workflow)
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

    if (!projectId) {
        console.warn('Project ID not found in app.json (extra.eas.projectId). Push notifications may fail in Expo Go.');
    }

    try {
        const pushTokenString = (await Notifications.getExpoPushTokenAsync({
            projectId,
        })).data;

        return pushTokenString;
    } catch (error: any) {
        // Handle Expo Go limitation gracefully
        if (error.message.includes('removed from Expo Go') || error.message.includes('development build')) {
            console.warn('Push Notifications are not supported in Expo Go (SDK 53+). Use a development build to test notifications.');
            return null;
        }

        console.error('Error getting push token:', error);

        return null;
    }
}

async function saveTokenToProfile(userId: string, token: string) {
    try {
        await userService.updateProfile(userId, { expo_push_token: token });
    } catch (e) {
        console.error('Failed to save push token:', e);
    }
}

export function usePushNotifications(id: string | undefined) {
    const router = useRouter();
    const [expoPushToken, setExpoPushToken] = useState<string | undefined>('');
    const [notification, setNotification] = useState<NotificationsModule.Notification | undefined>(undefined);
    const notificationListener = useRef<NotificationsModule.EventSubscription | undefined>(undefined);
    const responseListener = useRef<NotificationsModule.EventSubscription | undefined>(undefined);

    // Asks only after sign-in, and links this phone to whoever is signed in now.
    useEffect(() => {
        if (!Notifications || !id) return;
        let active = true;
        registerForPushNotificationsAsync().then(token => {
            if (!token || !active) return;
            setExpoPushToken(token);
            void saveTokenToProfile(id, token);
        });
        return () => {
            active = false;
        };
    }, [id]);

    useEffect(() => {
        if (!Notifications) return;
        notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
            setNotification(notification);
        });

        responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
            const data = response.notification.request.content.data;
            if (data?.conversationId) {
                router.push(`/messages/${data.conversationId}` as any);
            } else if (data && data.eventId) {
                router.push(`/events/${data.eventId}`);
            } else {
                router.push('/notifications');
            }
        });

        return () => {
            notificationListener.current && notificationListener.current.remove();
            responseListener.current && responseListener.current.remove();
        };
    }, [router]);

    return {
        expoPushToken,
        notification,
    };
}
