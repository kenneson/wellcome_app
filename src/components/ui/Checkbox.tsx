import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View, ViewStyle } from 'react-native';
import { AppIcon } from '@/components/ui/icon';
import { Palette } from '@/shared/constants/theme';

interface CheckboxProps {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    style?: ViewStyle;
}

export function Checkbox({ label, checked, onChange, style }: CheckboxProps) {
    return (
        <TouchableOpacity
            style={[styles.container, style]}
            onPress={() => onChange(!checked)}
            activeOpacity={0.7}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked }}
        >
            <View style={[styles.box, checked && styles.boxChecked]}>
                {checked && <AppIcon name="checkmark" size={18} color="#FFFFFF" />}
            </View>
            <Text style={styles.label}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 44,
    },
    box: {
        width: 24,
        height: 24,
        borderWidth: 1.5,
        borderColor: Palette.muted,
        borderRadius: 7,
        backgroundColor: Palette.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    boxChecked: {
        borderColor: Palette.orangeDeep,
        backgroundColor: Palette.orangeDeep,
    },
    label: {
        fontSize: 14,
        lineHeight: 21,
        color: Palette.ink,
        flex: 1,
        marginLeft: 10,
    },
});
