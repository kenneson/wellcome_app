import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Elevation, Palette, Spacing } from '@/shared/constants/theme';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { getNotice, noticeDuration, notify, subscribeToNotices, type NoticeKind } from '@/shared/lib/notify';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

const VISUAL: Record<NoticeKind, { icon: string; color: string; soft: string }> = {
    success: { icon: 'checkmark-circle', color: Palette.green, soft: Palette.greenSoft },
    error: { icon: 'alert-circle', color: Palette.danger, soft: Palette.dangerSoft },
    info: { icon: 'information-circle', color: Palette.blue, soft: Palette.blueSoft },
};

/** Draws the messages sent with `notify`. Mounted once, over every screen. */
export function NoticeHost() {
    const insets = useSafeAreaInsets();
    const reducedMotion = useReducedMotion();
    const notice = useSyncExternalStore(subscribeToNotices, getNotice, getNotice);
    const [entrance] = useState(() => new Animated.Value(0));

    useEffect(() => {
        if (!notice) return;
        AccessibilityInfo.announceForAccessibility([notice.title, notice.message].filter(Boolean).join('. '));

        entrance.setValue(reducedMotion ? 1 : 0);
        const animation = Animated.timing(entrance, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' });
        if (!reducedMotion) animation.start();

        const timer = setTimeout(notify.dismiss, noticeDuration(notice));
        return () => {
            clearTimeout(timer);
            animation.stop();
        };
    }, [entrance, notice, reducedMotion]);

    if (!notice) return null;
    const visual = VISUAL[notice.kind];

    const content = (
        <View style={[styles.area, { top: insets.top + Spacing.sm }]} pointerEvents="box-none">
            <Animated.View
                style={{
                    opacity: entrance,
                    transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
                }}
            >
                <Pressable
                    style={styles.card}
                    onPress={notify.dismiss}
                    accessibilityRole="alert"
                    accessibilityHint="Toque para fechar"
                    testID="notice"
                >
                    <View style={[styles.icon, { backgroundColor: visual.soft }]}>
                        <AppIcon name={visual.icon} size={20} color={visual.color} />
                    </View>
                    <View style={styles.texts}>
                        <Text style={styles.title}>{notice.title}</Text>
                        {notice.message ? <Text style={styles.message}>{notice.message}</Text> : null}
                    </View>
                </Pressable>
            </Animated.View>
        </View>
    );

    // On iPhone, screens opened as a modal cover everything outside this overlay.
    return Platform.OS === 'ios' ? <FullWindowOverlay>{content}</FullWindowOverlay> : content;
}

const styles = StyleSheet.create({
    area: {
        position: 'absolute',
        left: Spacing.lg,
        right: Spacing.lg,
        zIndex: 2000,
        alignItems: 'stretch',
    },
    card: {
        ...Elevation.card,
        shadowOpacity: 0.18,
        elevation: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        minHeight: 56,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    icon: {
        width: 36,
        height: 36,
        borderRadius: BorderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
    },
    texts: { flex: 1, gap: 2 },
    title: { fontSize: 15, fontWeight: '800', color: Palette.ink },
    message: { fontSize: 13, lineHeight: 18, color: Palette.inkSoft },
});
