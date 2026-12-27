import { showDialog } from '@/shared/lib/dialog';
import { AppIcon } from '@/components/ui/icon';
import { LocationAutocomplete } from '@/components/ui/LocationAutocomplete';
import { LocationMap } from '@/components/ui/LocationMap';
import { SelectionPill } from '@/components/ui/SelectionPill';
import { VenueTypeSelector } from '@/components/ui/VenueTypeSelector';
import { WellcomeButton, WellcomeField } from '@/components/ui/wellcome';
import { facilitiesFor } from '@/entities/event/model/venue';
import { useWizardStep } from '@/features/create-event/model/useWizardStep';
import { StepSection } from '@/features/create-event/ui/StepSection';
import { WizardStep } from '@/features/create-event/ui/WizardStep';
import { locationService } from '@/services/api/LocationService';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import * as Location from 'expo-location';
import React, { useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const RULES = ['Não é permitido fumar', 'Barulho moderado', 'Não indicado para crianças', 'Não aceita animais'];

export default function EventCreateLocation() {
    const wizard = useWizardStep(2);
    const { creation, errors, track } = wizard;
    const { data: { location }, updateLocation } = creation;
    const [loadingGPS, setLoadingGPS] = useState(false);
    const [showSearch, setShowSearch] = useState(false);
    const [gpsError, setGpsError] = useState('');
    const addressOnFocus = useRef('');
    const hasPin = location.latitude !== null && location.longitude !== null;

    const applyAddress = (result: Awaited<ReturnType<typeof locationService.reverseGeocode>>) => {
        const changedPlace = !!location.address.trim() && location.address !== result.displayName;
        updateLocation({
            address: result.displayName,
            city: result.city,
            state: result.stateCode || result.state,
            neighborhood: result.neighborhood,
            postalCode: result.postalCode,
            latitude: result.lat,
            longitude: result.lon,
            confirmed: false,
            // The permission was given for the previous place.
            ...(changedPlace ? { venuePermissionConfirmed: false } : {}),
        });
        setGpsError('');
    };

    const handleUseGPS = async () => {
        setLoadingGPS(true);
        setGpsError('');
        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                showDialog('Localização desativada', 'Autorize o acesso à localização nos ajustes do aparelho.', [
                    { text: 'Agora não', style: 'cancel' },
                    { text: 'Abrir ajustes', onPress: () => void Linking.openSettings() },
                ], 'location-outline');
                return;
            }
            const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            applyAddress(await locationService.reverseGeocode(current.coords.latitude, current.coords.longitude));
        } catch (error) {
            setGpsError(friendlyErrorMessage(error, 'Não foi possível obter sua localização. Tente buscar o endereço.'));
        } finally {
            setLoadingGPS(false);
        }
    };

    const toggle = (key: 'facilities' | 'rules', item: string) => {
        const current = location[key];
        updateLocation({ [key]: current.includes(item) ? current.filter((value) => value !== item) : [...current, item] });
    };

    const pills = (key: 'facilities' | 'rules', items: readonly string[]) => (
        <View style={styles.pills}>
            {items.map((item) => (
                <SelectionPill key={item} label={item} selected={location[key].includes(item)} onPress={() => toggle(key, item)} />
            ))}
        </View>
    );

    return (
        <WizardStep wizard={wizard} title="Local">
            <View style={styles.first} />
            <StepSection
                title="Em que tipo de lugar?"
                hint="Salão do prédio, espaço alugado ou área aberta que permita o encontro."
                onLayout={track('venueType', 'venuePermissionConfirmed')}
            >
                <VenueTypeSelector
                    value={location.venueType}
                    permissionConfirmed={location.venuePermissionConfirmed}
                    onChange={updateLocation}
                    error={errors.venueType ?? errors.venuePermissionConfirmed}
                />
            </StepSection>

            <StepSection
                title="Endereço"
                hint="Só quem tiver a participação confirmada vê o endereço completo. Os outros veem a cidade."
                error={errors.location || gpsError}
                onLayout={track('location', 'city', 'state')}
            >
                {location.address ? (
                    <>
                        <WellcomeField label="Endereço do evento">
                            <TextInput
                                style={[styles.input, styles.addressInput]}
                                placeholder="Rua, número e bairro"
                                placeholderTextColor={Palette.placeholder}
                                accessibilityLabel="Endereço do evento"
                                value={location.address}
                                maxLength={500}
                                onFocus={() => { addressOnFocus.current = location.address.trimEnd(); }}
                                // Adding a detail keeps the pin; changing the street asks to check it again.
                                onChangeText={(address) => updateLocation({
                                    address,
                                    confirmed: location.confirmed && address.startsWith(addressOnFocus.current),
                                })}
                                multiline
                                textAlignVertical="top"
                            />
                        </WellcomeField>
                        <Text style={styles.fieldHelp}>Complete com o bloco, o nome do salão ou um ponto de referência.</Text>

                        <View style={styles.row}>
                            <WellcomeField label="Cidade" className="flex-1" error={errors.city && !location.city.trim() ? 'Informe a cidade' : undefined}>
                                <TextInput
                                    style={styles.input}
                                    accessibilityLabel="Cidade"
                                    value={location.city}
                                    onChangeText={(city) => updateLocation({ city, confirmed: false })}
                                    autoCapitalize="words"
                                />
                            </WellcomeField>
                            <WellcomeField label="Estado" className="w-[34%]" error={errors.city && !location.state.trim() ? 'Informe a UF' : undefined}>
                                <TextInput
                                    style={styles.input}
                                    placeholder="UF"
                                    placeholderTextColor={Palette.placeholder}
                                    accessibilityLabel="Estado, sigla"
                                    value={location.state}
                                    onChangeText={(state) => updateLocation({ state: state.toUpperCase().slice(0, 2), confirmed: false })}
                                    autoCapitalize="characters"
                                    maxLength={2}
                                />
                            </WellcomeField>
                        </View>

                        <TouchableOpacity style={styles.change} onPress={() => setShowSearch(true)} accessibilityRole="button">
                            <AppIcon name="search" size={18} color={Palette.orangeDeep} />
                            <Text style={styles.changeText}>Buscar outro endereço</Text>
                        </TouchableOpacity>
                    </>
                ) : (
                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={[styles.searchField, errors.location ? styles.searchFieldError : null]}
                            onPress={() => setShowSearch(true)}
                            accessibilityRole="button"
                            accessibilityLabel="Buscar endereço"
                        >
                            <AppIcon name="search" size={20} color={Palette.muted} />
                            <Text style={styles.searchPlaceholder}>Rua, número e cidade</Text>
                        </TouchableOpacity>
                        {/* Android only shares the approximate location, which would fill in the wrong street. */}
                        {Platform.OS !== 'android' ? (
                            <WellcomeButton
                                label="Estou no local agora"
                                icon="navigate-outline"
                                variant="outline"
                                loading={loadingGPS}
                                onPress={() => void handleUseGPS()}
                            />
                        ) : null}
                    </View>
                )}
            </StepSection>

            {hasPin || errors.coordinates ? (
                <StepSection title="Ponto no mapa" error={errors.coordinates} onLayout={track('coordinates')}>
                    {hasPin ? (
                        <LocationMap
                            latitude={location.latitude as number}
                            longitude={location.longitude as number}
                            confirmed={location.confirmed}
                            onConfirm={(coordinates) => updateLocation({ ...coordinates, confirmed: true })}
                        />
                    ) : (
                        <WellcomeButton label="Localizar no mapa" icon="search" variant="outline" onPress={() => setShowSearch(true)} />
                    )}
                </StepSection>
            ) : null}

            <StepSection title="O que o lugar oferece" optional>
                {pills('facilities', facilitiesFor(location.venueType, location.facilities))}
            </StepSection>
            <StepSection title="Regras do lugar" optional>
                {pills('rules', RULES)}
            </StepSection>

            <LocationAutocomplete
                visible={showSearch}
                value={location.address}
                onClose={() => setShowSearch(false)}
                onSelectAddress={applyAddress}
                allowIncompleteAddress
            />
        </WizardStep>
    );
}

const styles = StyleSheet.create({
    first: { height: Spacing.xl },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    row: { flexDirection: 'row', gap: Spacing.md },
    input: { minHeight: 48, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, fontSize: 16, color: Palette.ink },
    addressInput: { minHeight: 76 },
    fieldHelp: { marginTop: -Spacing.sm, marginBottom: Spacing.lg, fontSize: 13, lineHeight: 18, color: Palette.muted },
    actions: { gap: Spacing.md },
    searchField: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        paddingHorizontal: Spacing.lg,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    searchFieldError: { borderColor: Palette.danger },
    searchPlaceholder: { fontSize: 16, color: Palette.placeholder },
    change: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    changeText: { fontSize: 15, fontWeight: '800', color: Palette.orangeDeep },
});
