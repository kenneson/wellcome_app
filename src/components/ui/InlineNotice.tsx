import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type InlineNoticeProps = {
    message?: string | null;
    kind?: 'error' | 'info';
};

/** Message kept on the screen, next to what the person has to fix. Draws nothing without a message. */
export function InlineNotice({ message, kind = 'error' }: InlineNoticeProps) {
    if (!message) return null;
    const isError = kind === 'error';

    return (
        <View
            style={[styles.box, isError ? styles.error : styles.info]}
            accessible
            accessibilityRole={isError ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
        >
            <AppIcon name={isError ? 'alert-circle' : 'information-circle'} size={18} color={isError ? Palette.danger : Palette.blue} />
            <Text style={[styles.text, { color: isError ? Palette.danger : Palette.ink }]}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.lg,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
    },
    error: { backgroundColor: Palette.dangerSoft },
    info: { backgroundColor: Palette.blueSoft },
    text: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
});
