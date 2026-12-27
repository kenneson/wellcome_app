import { Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, View, ViewProps } from 'react-native';

interface StepSectionProps extends Pick<ViewProps, 'onLayout'> {
    title?: string;
    hint?: string;
    optional?: boolean;
    error?: string;
    children: React.ReactNode;
}

/** Titled block of a step, with its error right below. */
export function StepSection({ title, hint, optional, error, onLayout, children }: StepSectionProps) {
    return (
        <View style={styles.section} onLayout={onLayout}>
            {title ? (
                <View style={styles.header}>
                    <Text style={styles.title} accessibilityRole="header">{title}</Text>
                    {optional ? <Text style={styles.optional}>Opcional</Text> : null}
                </View>
            ) : null}
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
            <View style={title || hint ? styles.body : undefined}>{children}</View>
            {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { marginBottom: Spacing.xxl },
    header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
    title: { flexShrink: 1, fontSize: 18, fontWeight: '800', color: Palette.ink },
    optional: { fontSize: 13, color: Palette.muted },
    hint: { marginTop: 2, fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    body: { marginTop: Spacing.md },
    error: { marginTop: Spacing.sm, fontSize: 13, lineHeight: 18, color: Palette.danger },
});
