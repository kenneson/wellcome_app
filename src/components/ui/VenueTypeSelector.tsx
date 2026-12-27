import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Checkbox } from '@/components/ui/Checkbox';
import { SelectionCard } from '@/components/ui/SelectionCard';
import { VENUE_OPTIONS, VenueType } from '@/entities/event/model/venue';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';

interface VenueTypeSelectorProps {
    value: VenueType | null;
    permissionConfirmed: boolean;
    onChange: (updates: { venueType?: VenueType; venuePermissionConfirmed: boolean }) => void;
    error?: string;
}

export function VenueTypeSelector({ value, permissionConfirmed, onChange, error }: VenueTypeSelectorProps) {
    return (
        <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de lugar">
            <View style={styles.options}>
                {VENUE_OPTIONS.map((option) => {
                    const selected = value === option.value;
                    return (
                        <View key={option.value}>
                            <SelectionCard
                                label={option.label}
                                description={option.description}
                                icon={option.icon}
                                selected={selected}
                                onPress={() => {
                                    if (!selected) onChange({ venueType: option.value, venuePermissionConfirmed: false });
                                }}
                            />
                            {selected && !!option.permission && (
                                <View style={styles.permission}>
                                    <Checkbox
                                        label={option.permission}
                                        checked={permissionConfirmed}
                                        onChange={(venuePermissionConfirmed) => onChange({ venuePermissionConfirmed })}
                                    />
                                </View>
                            )}
                        </View>
                    );
                })}
            </View>
            {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    options: {
        gap: Spacing.md,
    },
    permission: {
        marginTop: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    error: {
        fontSize: 12,
        color: Palette.danger,
        marginTop: Spacing.sm,
    },
});
