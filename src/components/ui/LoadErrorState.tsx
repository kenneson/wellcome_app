import { AppIcon } from '@/components/ui/icon';
import { WellcomeButton } from '@/components/ui/wellcome';
import { Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type LoadErrorStateProps = {
    title: string;
    message?: string;
    onRetry: () => void;
};

/** Fills the screen when its content could not be loaded, with a way to try again. */
export function LoadErrorState({ title, message = 'Verifique sua internet e tente novamente.', onRetry }: LoadErrorStateProps) {
    return (
        <View style={styles.container}>
            <AppIcon name="cloud-offline-outline" size={44} color={Palette.orangeDeep} />
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.message}>{message}</Text>
            <WellcomeButton label="Tentar novamente" onPress={onRetry} fullWidth={false} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.md,
        padding: Spacing.xxl,
    },
    title: { fontSize: 18, fontWeight: '800', color: Palette.ink, textAlign: 'center' },
    message: { marginBottom: Spacing.sm, fontSize: 14, lineHeight: 20, color: Palette.muted, textAlign: 'center' },
});
