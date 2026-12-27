import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { AppIcon } from '@/components/ui/icon';
import { Palette } from '@/shared/constants/theme';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

interface SelectionCardProps {
    label: string;
    description?: string;
    icon?: string;
    selected: boolean;
    onPress: () => void;
    style?: ViewStyle;
}

export function SelectionCard({ label, description, icon, selected, onPress, style }: SelectionCardProps) {
    const scale = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const handlePressIn = () => {
        scale.set(withSpring(0.98));
    };

    const handlePressOut = () => {
        scale.set(withSpring(1));
    };

    return (
        <Pressable
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={style}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityHint={description}
            accessibilityState={{ selected }}
        >
            <Animated.View style={animatedStyle}>
                <View style={[styles.card, selected && styles.cardSelected]}>
                    {icon ? (
                        <View style={[styles.icon, selected && styles.iconSelected]}>
                            <AppIcon name={icon} size={20} color={selected ? '#FFFFFF' : Palette.orangeDeep} />
                        </View>
                    ) : null}
                    <View style={styles.content}>
                        <Text style={[styles.label, selected && styles.labelSelected]}>
                            {label}
                        </Text>
                        {description && (
                            <Text style={[styles.description, selected && styles.descriptionSelected]}>
                                {description}
                            </Text>
                        )}
                    </View>
                    {selected && description ? <View style={styles.check}><AppIcon name="checkmark-circle" size={22} color={Palette.orangeDeep} /></View> : null}
                </View>
            </Animated.View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minWidth: 100,
        paddingVertical: 14,
        paddingHorizontal: 18,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    cardSelected: {
        borderColor: Palette.orangeDeep,
        backgroundColor: Palette.orangeSoft,
    },
    check: {
        width: 22,
        flexShrink: 0,
    },
    icon: {
        flexShrink: 0,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.orangeSoft,
    },
    iconSelected: {
        backgroundColor: Palette.orangeDeep,
    },
    content: {
        flexShrink: 1,
        flexGrow: 1,
        alignItems: 'flex-start',
        gap: 4,
    },
    label: {
        fontSize: 15,
        fontWeight: '800',
        color: Palette.inkSoft,
    },
    labelSelected: {
        color: Palette.ink,
    },
    description: {
        fontSize: 13,
        lineHeight: 19,
        color: Palette.muted,
    },
    descriptionSelected: {
        color: Palette.inkSoft,
    },
});
