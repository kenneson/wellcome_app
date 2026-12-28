import { AppIcon } from '@/components/ui/icon';
import { Palette } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface EventMapProps {
    coordinate: { latitude: number; longitude: number };
    onPress: () => void;
}

/** react-native-maps has no web version, so the browser shows a pin; "Abrir mapa" sits on top of it. */
export function EventMap(_props: EventMapProps) {
    return (
        <View style={styles.placeholder}>
            <AppIcon name="location" size={36} color={Palette.orangeDeep} />
        </View>
    );
}

const styles = StyleSheet.create({
    placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.track },
});
