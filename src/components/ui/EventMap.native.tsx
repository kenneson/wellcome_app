import React from 'react';
import { Platform } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

interface EventMapProps {
    coordinate: { latitude: number; longitude: number };
    onPress: () => void;
}

export function EventMap({ coordinate, onPress }: EventMapProps) {
    return (
        <MapView
            style={{ width: '100%', height: '100%' }}
            initialRegion={{
                ...coordinate,
                latitudeDelta: 0.008,
                longitudeDelta: 0.008
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            liteMode={Platform.OS === 'android'}
            onPress={onPress}
            accessibilityLabel="Mapa do local do evento"
        >
            <Marker coordinate={coordinate} />
        </MapView>
    );
}
