import { AppIcon } from '@/components/ui/icon';
import { WellcomeButton } from '@/components/ui/wellcome/WellcomeButton';
import { BorderRadius, Elevation, Palette, Spacing } from '@/shared/constants/theme';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { answerDialog, getDialog, subscribeToDialogs } from '@/shared/lib/dialog';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

/** Draws the questions asked with `showDialog`. Mounted once, over every screen. */
export function DialogHost() {
    const insets = useSafeAreaInsets();
    const reducedMotion = useReducedMotion();
    const dialog = useSyncExternalStore(subscribeToDialogs, getDialog, getDialog);
    const [entrance] = useState(() => new Animated.Value(0));

    useEffect(() => {
        if (!dialog) return;
        Keyboard.dismiss();
        entrance.setValue(reducedMotion ? 1 : 0);
        if (reducedMotion) return;
        const animation = Animated.timing(entrance, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' });
        animation.start();
        return () => animation.stop();
    }, [dialog, entrance, reducedMotion]);

    if (!dialog) return null;

    const cancel = () => answerDialog(dialog.id, dialog.buttons.find((button) => button.style === 'cancel'));
    // What the person asked for comes first, the way out comes last.
    const buttons = [...dialog.buttons].sort((first, second) => Number(first.style === 'cancel') - Number(second.style === 'cancel'));
    const mainButton = buttons[0];
    const destructive = mainButton?.style === 'destructive';

    const content = (
        <Animated.View
            style={[styles.scrim, { opacity: entrance, paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing.xl }]}
            accessibilityViewIsModal
            onAccessibilityEscape={cancel}
        >
            <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessible={false} testID="dialog-backdrop" />
            <Animated.View style={[styles.card, { transform: [{ scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
                <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
                    <View style={[styles.icon, destructive && styles.iconDestructive]}>
                        <AppIcon name={dialog.icon} size={28} color={destructive ? Palette.danger : Palette.orangeDeep} />
                    </View>
                    <Text style={styles.title} accessibilityRole="header">{dialog.title}</Text>
                    <Text style={styles.message}>{dialog.message}</Text>
                </ScrollView>
                <View style={styles.actions}>
                    {buttons.map((button) => (
                        <WellcomeButton
                            key={button.text}
                            label={button.text}
                            variant={button.style === 'cancel' || button !== mainButton ? 'outline' : button.style === 'destructive' ? 'danger' : 'primary'}
                            onPress={() => answerDialog(dialog.id, button)}
                        />
                    ))}
                </View>
            </Animated.View>
        </Animated.View>
    );

    // On iPhone a Modal can't open over another one, and this overlay can. Android needs the Modal for its back button.
    return Platform.OS === 'ios'
        ? <FullWindowOverlay>{content}</FullWindowOverlay>
        : <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={cancel}>{content}</Modal>;
}

const styles = StyleSheet.create({
    scrim: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 1900,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.xxl,
        backgroundColor: Palette.scrim,
    },
    card: {
        ...Elevation.card,
        width: '100%',
        maxWidth: 400,
        maxHeight: '100%',
        padding: Spacing.xxl,
        borderRadius: BorderRadius.sheet,
        backgroundColor: Palette.surface,
    },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { alignItems: 'center' },
    icon: {
        width: 60,
        height: 60,
        marginBottom: Spacing.lg,
        borderRadius: BorderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.orangeSoft,
    },
    iconDestructive: { backgroundColor: Palette.dangerSoft },
    title: { fontSize: 20, lineHeight: 26, fontWeight: '800', textAlign: 'center', color: Palette.ink },
    message: { marginTop: Spacing.sm, fontSize: 15, lineHeight: 22, textAlign: 'center', color: Palette.inkSoft },
    actions: { marginTop: Spacing.xxl, gap: Spacing.sm },
});
