import { AppIcon } from '@/components/ui/icon';
import { LocationPinFooter } from '@/components/ui/LocationPinFooter';
import { Palette } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface LocationMapProps {
    latitude: number;
    longitude: number;
    confirmed: boolean;
    onConfirm: (coordinates: { latitude: number; longitude: number }) => void;
}

export function LocationMap({ latitude, longitude, confirmed, onConfirm }: LocationMapProps) {
    return (
        <View style={styles.card}>
            <View style={styles.placeholder}>
                <AppIcon name="location" size={36} color={Palette.orangeDeep} />
            </View>
            <LocationPinFooter
                confirmed={confirmed}
                help="Confira se o endereço acima é o do evento."
                onConfirm={() => onConfirm({ latitude, longitude })}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    card: { overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.surface },
    placeholder: { height: 160, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.track },
});
