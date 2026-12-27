import { AppIcon } from '@/components/ui/icon';
import { WellcomeButton } from '@/components/ui/wellcome';
import { Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface LocationPinFooterProps {
    confirmed: boolean;
    help: string;
    onConfirm: () => void;
}

/** What to do with the pin, below the map. */
export function LocationPinFooter({ confirmed, help, onConfirm }: LocationPinFooterProps) {
    return (
        <View style={styles.footer}>
            {confirmed ? (
                <View style={styles.confirmed} accessible accessibilityLiveRegion="polite">
                    <AppIcon name="checkmark-circle" size={20} color={Palette.green} />
                    <Text style={styles.confirmedText}>Ponto confirmado</Text>
                </View>
            ) : null}
            <Text style={styles.help}>{help}</Text>
            {confirmed ? null : <WellcomeButton label="O ponto está certo" icon="location" onPress={onConfirm} />}
        </View>
    );
}

const styles = StyleSheet.create({
    footer: { gap: Spacing.sm, padding: Spacing.lg },
    confirmed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    confirmedText: { fontSize: 15, fontWeight: '800', color: Palette.green },
    help: { fontSize: 13, lineHeight: 19, color: Palette.inkSoft },
});
