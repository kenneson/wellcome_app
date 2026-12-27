import { LocationPinFooter } from '@/components/ui/LocationPinFooter';
import { Palette } from '@/shared/constants/theme';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

interface LocationMapProps {
    latitude: number;
    longitude: number;
    confirmed: boolean;
    onConfirm: (coordinates: { latitude: number; longitude: number }) => void;
}

export function LocationMap({ latitude, longitude, confirmed, onConfirm }: LocationMapProps) {
    const [candidate, setCandidate] = useState({ latitude, longitude });
    const candidateConfirmed = confirmed
        && Math.abs(candidate.latitude - latitude) < 0.000001
        && Math.abs(candidate.longitude - longitude) < 0.000001;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new address moves the pin
    useEffect(() => setCandidate({ latitude, longitude }), [latitude, longitude]);

    return (
        <View style={styles.card}>
            <MapView
                style={styles.map}
                region={{ ...candidate, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
                onPress={(event) => setCandidate(event.nativeEvent.coordinate)}
                accessibilityLabel="Mapa com o ponto do evento"
            >
                <Marker
                    coordinate={candidate}
                    draggable
                    onDragEnd={(event) => setCandidate(event.nativeEvent.coordinate)}
                />
            </MapView>
            <LocationPinFooter
                confirmed={candidateConfirmed}
                help={candidateConfirmed
                    ? 'Se precisar mudar, toque no mapa ou arraste o marcador.'
                    : 'Toque no mapa ou arraste o marcador até a entrada do lugar.'}
                onConfirm={() => onConfirm(candidate)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    card: { overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.surface },
    map: { width: '100%', height: 210 },
});
