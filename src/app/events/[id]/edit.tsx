import { SelectionSection } from '@/components/ui/SelectionSection';
import { LocationAutocomplete } from '@/components/ui/LocationAutocomplete';
import { VenueTypeSelector } from '@/components/ui/VenueTypeSelector';
import { LocationMap } from '@/components/ui/LocationMap';
import { CuisinePicker } from '@/components/ui/CuisinePicker';
import { GuestStepper } from '@/components/ui/GuestStepper';
import { EVENT_TYPES, VIBES } from '@/entities/event/model/options';
import { MIN_DESCRIPTION, validateVenue } from '@/features/create-event/model/eventCreationValidation';
import { endAt, moveStart } from '@/features/create-event/model/schedule';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { eventService } from '@/services/api/EventService';
import { EventCreationProvider, useEventCreation } from '@/shared/context/EventCreationContext';
import { formatEventPriceInput, INVALID_EVENT_PRICE_MESSAGE, isValidEventPrice, parseEventPrice } from '@/shared/config/payments';
import { AppIcon as Ionicons } from '@/components/ui/icon';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { BrandSheet, BrandStackHeader, WellcomeButton, WellcomeDatePickerSheet } from '@/components/ui/wellcome';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { InlineNotice } from '@/components/ui/InlineNotice';
import { LoadErrorState } from '@/components/ui/LoadErrorState';
import { notify } from '@/shared/lib/notify';

type PickerKind = 'date' | 'start' | 'end';

const PICKER_TITLES: Record<PickerKind, string> = { date: 'Data do evento', start: 'Horário de início', end: 'Horário de término' };

function EditEventForm() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const reducedMotion = useReducedMotion();
    const {
        data,
        loadEvent,
        setEventType,
        toggleCuisineType,
        toggleVibe,
        updateDetails,
        updateLocation
    } = useEventCreation();

    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const insets = useSafeAreaInsets();
    const [formError, setFormError] = useState<string | null>(null);
    const [activePicker, setActivePicker] = useState<PickerKind | null>(null);
    const [pickerValue, setPickerValue] = useState(new Date());
    const [showLocationSearch, setShowLocationSearch] = useState(false);
    const loadEventRef = useRef(loadEvent);
    // eslint-disable-next-line react-hooks/refs -- keeps the latest loader without refetching on every render
    loadEventRef.current = loadEvent;

    const fetchEvent = useCallback(async () => {
        try {
            setLoading(true);
            setLoadFailed(false);
            const eventData = await eventService.getEventById(id as string);
            loadEventRef.current(eventData);
        } catch {
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch when the id changes
        if (id) void fetchEvent();
    }, [id, fetchEvent]);

    async function handleSave() {
        const missing = [
            !data.details.title.trim() && 'Informe o título do evento.',
            data.details.description.trim().length < MIN_DESCRIPTION && `A descrição precisa ter pelo menos ${MIN_DESCRIPTION} caracteres.`,
            !data.details.date && 'Escolha a data do evento.',
            !Number(data.details.maxGuests) && 'Informe quantas pessoas você vai receber.',
            data.cuisineTypes.length === 0 && 'Escolha pelo menos uma culinária.',
            (!data.location.address || !data.location.city || !data.location.state) && 'Busque o endereço completo do evento.',
            (data.location.latitude === null || data.location.longitude === null || !data.location.confirmed) && 'Confirme o ponto no mapa.',
            !data.details.pricePerGuest.trim() && 'Informe o valor. Para um evento gratuito, use 0,00.',
        ].find(Boolean);
        if (missing) {
            setFormError(missing);
            return;
        }

        // Older events have no type; only ask for permission once the host picks one.
        const venueErrors = data.location.venueType ? Object.values(validateVenue(data)) : [];
        if (venueErrors.length > 0) {
            setFormError(venueErrors[0] ?? null);
            return;
        }

        const price = parseEventPrice(data.details.pricePerGuest);
        if (!isValidEventPrice(price)) {
            setFormError(INVALID_EVENT_PRICE_MESSAGE);
            return;
        }

        try {
            setFormError(null);
            setSaving(true);
            await eventService.updateEvent(id as string, data);
            notify.success('Evento atualizado');
            router.back();
        } catch (error: any) {
            setFormError(friendlyErrorMessage(error, 'Não foi possível salvar o evento. Tente novamente.'));
        } finally {
            setSaving(false);
        }
    }

    const { date, endTime } = data.details;

    const openPicker = (kind: PickerKind) => {
        setPickerValue((kind === 'end' ? endTime : date) ?? new Date());
        setActivePicker(kind);
    };

    const applyPicker = (kind: PickerKind, selected: Date) => {
        const start = new Date(kind === 'date' ? selected : date ?? selected);
        if (kind === 'end') {
            updateDetails({ endTime: endAt(start, selected.getHours(), selected.getMinutes()) });
        } else {
            const time = kind === 'start' ? selected : date;
            if (time) start.setHours(time.getHours(), time.getMinutes(), 0, 0);
            updateDetails(moveStart(data.details, start));
        }
        setActivePicker(null);
    };

    if (loading) {
        return (
            <View style={styles.container}>
                <BrandStackHeader eyebrow="SEU EVENTO" title="Editar evento" backIcon="close" onBack={() => router.back()} />
                <BrandSheet>
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={Palette.orange} />
                    </View>
                </BrandSheet>
            </View>
        );
    }

    if (loadFailed) {
        return (
            <View style={styles.container}>
                <BrandStackHeader eyebrow="SEU EVENTO" title="Editar evento" backIcon="close" onBack={() => router.back()} />
                <BrandSheet>
                    <LoadErrorState title="Não foi possível carregar o evento" onRetry={() => void fetchEvent()} />
                </BrandSheet>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <BrandStackHeader
                eyebrow="SEU EVENTO"
                title="Editar evento"
                backIcon="close"
                onBack={() => router.back()}
            />
            <BrandSheet>
            <KeyboardAwareScrollView
                enableOnAndroid={true}
                extraScrollHeight={40}
                extraHeight={120}
                enableResetScrollToCoords={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ ...styles.content, paddingBottom: insets.bottom + Spacing.xxxl }}
                style={styles.flex}
            >
                {/* Basic Info */}
                <Text style={styles.sectionHeader}>Informações básicas</Text>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Título do evento</Text>
                    <TextInput
                        style={styles.input}
                        value={data.details.title}
                        onChangeText={(text) => updateDetails({ title: text })}
                        placeholder="Nome do seu evento"
                        accessibilityLabel="Título do evento"
                        placeholderTextColor={Palette.placeholder}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Descrição</Text>
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        value={data.details.description}
                        onChangeText={(text) => updateDetails({ description: text })}
                        placeholder="Descreva seu evento..."
                        accessibilityLabel="Descrição"
                        placeholderTextColor={Palette.placeholder}
                        multiline
                        textAlignVertical="top"
                    />
                </View>

                {/* Date & Time */}
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Data</Text>
                    <PickerButton icon="calendar-outline" name="Data do evento" value={date?.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })} onPress={() => openPicker('date')} />
                </View>
                <View style={styles.row}>
                    <View style={[styles.inputGroup, styles.flex]}>
                        <Text style={styles.label}>Início</Text>
                        <PickerButton icon="time-outline" name="Horário de início" value={formatTime(date)} onPress={() => openPicker('start')} />
                    </View>
                    <View style={[styles.inputGroup, styles.flex]}>
                        <Text style={styles.label}>Término</Text>
                        <PickerButton icon="time-outline" name="Horário de término" value={formatTime(endTime)} onPress={() => openPicker('end')} />
                    </View>
                </View>

                {/* Location */}
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Tipo de lugar</Text>
                    <VenueTypeSelector
                        value={data.location.venueType}
                        permissionConfirmed={data.location.venuePermissionConfirmed}
                        onChange={updateLocation}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Endereço</Text>
                    <TouchableOpacity style={styles.locationButton} onPress={() => setShowLocationSearch(true)} accessibilityRole="button" accessibilityLabel="Buscar endereço">
                        <Ionicons name="search" size={19} color={Palette.orangeDeep} />
                        <View style={styles.locationTextContainer}>
                            <Text style={data.location.address ? styles.locationText : styles.locationPlaceholder} numberOfLines={2}>
                                {data.location.address || 'Buscar endereço completo'}
                            </Text>
                            {!!data.location.city && !data.location.address.includes(data.location.city) && <Text style={styles.locationCity}>{data.location.city} - {data.location.state}</Text>}
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={Palette.muted} />
                    </TouchableOpacity>
                </View>

                {data.location.latitude !== null && data.location.longitude !== null && (
                    <View style={styles.inputGroup}>
                        <LocationMap
                            latitude={data.location.latitude}
                            longitude={data.location.longitude}
                            confirmed={data.location.confirmed}
                            onConfirm={({ latitude, longitude }) => updateLocation({ latitude, longitude, confirmed: true })}
                        />
                    </View>
                )}

                {/* Guests & Price */}
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Vagas</Text>
                    <GuestStepper value={data.details.maxGuests} onChange={(maxGuests) => updateDetails({ maxGuests })} />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Valor por pessoa (R$)</Text>
                    <TextInput
                        style={styles.input}
                        value={data.details.pricePerGuest}
                        onChangeText={(text) => updateDetails({ pricePerGuest: formatEventPriceInput(text) })}
                        accessibilityLabel="Valor por pessoa em reais"
                        keyboardType="number-pad"
                        placeholder="0,00"
                        placeholderTextColor={Palette.placeholder}
                    />
                    <Text style={styles.help}>Para um evento gratuito, use 0,00.</Text>
                </View>

                <View style={styles.section}>
                    <SelectionSection title="Tipo de evento" items={EVENT_TYPES} selectedItems={data.eventType} onSelect={setEventType} variant="grid" />
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Culinária</Text>
                    <CuisinePicker selected={data.cuisineTypes} onToggle={toggleCuisineType} />
                </View>

                <View style={styles.section}>
                    <SelectionSection title="Clima do evento" items={VIBES} selectedItems={data.vibe || []} onSelect={toggleVibe} isMultiSelect variant="pill" />
                </View>

                <InlineNotice message={formError} />
                <WellcomeButton label={saving ? 'Salvando...' : 'Salvar alterações'} loading={saving} onPress={() => void handleSave()} />
            </KeyboardAwareScrollView>
            </BrandSheet>

            {Platform.OS === 'ios' && activePicker ? (
                <WellcomeDatePickerSheet
                    visible
                    title={PICKER_TITLES[activePicker]}
                    value={pickerValue}
                    mode={activePicker === 'date' ? 'date' : 'time'}
                    minimumDate={activePicker === 'date' ? new Date() : undefined}
                    reducedMotion={reducedMotion}
                    onChange={setPickerValue}
                    onCancel={() => setActivePicker(null)}
                    onConfirm={() => applyPicker(activePicker, pickerValue)}
                />
            ) : null}
            {Platform.OS === 'android' && activePicker ? (
                <DateTimePicker
                    value={pickerValue}
                    mode={activePicker === 'date' ? 'date' : 'time'}
                    is24Hour
                    minimumDate={activePicker === 'date' ? new Date() : undefined}
                    onChange={(event, value) => {
                        if (event.type === 'dismissed' || !value) setActivePicker(null);
                        else applyPicker(activePicker, value);
                    }}
                />
            ) : null}

            <LocationAutocomplete
                value={data.location.address}
                visible={showLocationSearch}
                onClose={() => setShowLocationSearch(false)}
                onSelectAddress={(result) => updateLocation({
                    address: result.displayName,
                    city: result.city,
                    state: result.stateCode || result.state,
                    neighborhood: result.neighborhood,
                    postalCode: result.postalCode,
                    latitude: result.lat,
                    longitude: result.lon,
                    confirmed: false,
                })}
            />
        </View>
    );
}

function PickerButton({ icon, name, value, onPress }: { icon: string; name: string; value?: string; onPress: () => void }) {
    return (
        <TouchableOpacity style={styles.dateButton} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}: ${value ?? 'não escolhido'}`}>
            <Ionicons name={icon} size={18} color={Palette.orangeDeep} />
            <Text style={styles.dateText}>{value ?? 'Escolher'}</Text>
        </TouchableOpacity>
    );
}

function formatTime(value: Date | null) {
    return value?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function EditEventScreen() {
    return (
        <EventCreationProvider>
            <EditEventForm />
        </EventCreationProvider>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Palette.paper,
    },
    flex: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        padding: Spacing.xl,
    },
    sectionHeader: {
        fontSize: 18,
        fontWeight: '800',
        marginBottom: Spacing.lg,
        color: Palette.ink,
    },
    section: {
        marginTop: Spacing.lg,
        marginBottom: Spacing.lg,
    },
    help: {
        marginTop: Spacing.sm,
        fontSize: 13,
        color: Palette.muted,
    },
    inputGroup: {
        marginBottom: Spacing.lg,
    },
    label: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        color: Palette.inkSoft,
        marginBottom: Spacing.sm,
    },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: Palette.line,
        borderRadius: BorderRadius.lg,
        backgroundColor: Palette.surface,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        fontSize: 15,
        color: Palette.ink,
    },
    textArea: {
        height: 110,
    },
    row: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    dateButton: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        borderWidth: 1,
        borderColor: Palette.line,
        borderRadius: BorderRadius.lg,
        backgroundColor: Palette.surface,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
    },
    dateText: {
        fontSize: 15,
        fontWeight: '700',
        color: Palette.ink,
    },
    locationButton: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderWidth: 1,
        borderColor: Palette.line,
        borderRadius: BorderRadius.lg,
        backgroundColor: Palette.surface,
        paddingHorizontal: Spacing.lg,
        paddingVertical: 10,
    },
    locationTextContainer: {
        flex: 1,
    },
    locationText: {
        color: Palette.ink,
        fontSize: 15,
        fontWeight: '700',
    },
    locationPlaceholder: {
        color: Palette.subtle,
        fontSize: 15,
    },
    locationCity: {
        color: Palette.muted,
        fontSize: 12,
        marginTop: 3,
    },
});
