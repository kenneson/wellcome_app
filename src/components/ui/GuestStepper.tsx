import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const MAX = 1000;

interface GuestStepperProps {
    value: string;
    onChange: (value: string) => void;
    invalid?: boolean;
}

/** Number of guests: type it or adjust one by one. */
export function GuestStepper({ value, onChange, invalid = false }: GuestStepperProps) {
    const current = Number(value) || 0;
    // Starts from a common table size instead of making the host tap from one.
    const step = (difference: -1 | 1) => onChange(String(current === 0 ? 8 : Math.min(MAX, Math.max(1, current + difference))));

    return (
        <View style={[styles.box, invalid && styles.invalid]}>
            <StepButton icon="remove" label="Menos uma vaga" disabled={current <= 1} onPress={() => step(-1)} />
            <View style={styles.center}>
                <TextInput
                    style={styles.input}
                    value={value}
                    placeholder="0"
                    placeholderTextColor={Palette.subtle}
                    keyboardType="number-pad"
                    maxLength={4}
                    accessibilityLabel="Número de vagas"
                    onChangeText={(text) => onChange(text.replace(/\D/g, '').replace(/^0+/, ''))}
                />
                <Text style={styles.unit}>{current === 1 ? 'vaga' : 'vagas'}</Text>
            </View>
            <StepButton icon="add" label="Mais uma vaga" disabled={current >= MAX} onPress={() => step(1)} />
        </View>
    );
}

function StepButton({ icon, label, disabled, onPress }: { icon: string; label: string; disabled: boolean; onPress: () => void }) {
    return (
        <TouchableOpacity
            style={[styles.button, disabled && styles.buttonDisabled]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
        >
            <AppIcon name={icon} size={22} color={Palette.orangeDeep} />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    box: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.sm,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    invalid: { borderColor: Palette.danger },
    button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: Palette.orangeSoft },
    buttonDisabled: { opacity: 0.4 },
    center: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
    input: { width: 64, minHeight: 48, padding: 0, textAlign: 'right', fontSize: 22, fontWeight: '800', color: Palette.ink },
    unit: { width: 64, fontSize: 16, color: Palette.inkSoft },
});
