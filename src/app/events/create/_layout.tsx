import { LoadErrorState } from '@/components/ui/LoadErrorState';
import { BrandSheet, BrandStackHeader } from '@/components/ui/wellcome';
import { EventCreationProvider, useEventCreation } from '@/shared/context/EventCreationContext';
import { Palette } from '@/shared/constants/theme';
import { Stack } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

/** Covers the steps while a saved draft opens, so nobody types over a form that is about to change. */
function DraftGate() {
    const { restoring, restoreFailed, retryRestore } = useEventCreation();
    if (!restoring) return null;

    return (
        <View style={styles.gate}>
            <BrandStackHeader eyebrow="NOVO EVENTO" title="Abrindo rascunho" backIcon="close" />
            <BrandSheet>
                {restoreFailed ? (
                    <LoadErrorState title="Não foi possível abrir o rascunho" onRetry={retryRestore} />
                ) : (
                    <View style={styles.loading} accessibilityLabel="Carregando rascunho">
                        <ActivityIndicator size="large" color={Palette.orangeDeep} />
                    </View>
                )}
            </BrandSheet>
        </View>
    );
}

export default function CreateEventLayout() {
    return (
        <EventCreationProvider enableDrafts>
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="menu" />
                <Stack.Screen name="location" />
                <Stack.Screen name="details" />
                <Stack.Screen name="settings" />
            </Stack>
            <DraftGate />
        </EventCreationProvider>
    );
}

const styles = StyleSheet.create({
    gate: { ...StyleSheet.absoluteFill, backgroundColor: Palette.paper },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
