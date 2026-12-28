import { SearchEmptyState, SearchModal, SearchResultRow } from '@/components/ui/SearchModal';
import { AppIcon as Ionicons } from '@/components/ui/icon';
import { GeocodingResult, GeocodingSuggestion, locationService } from '@/services/api/LocationService';
import { Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import * as Crypto from 'expo-crypto';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hasUsableGeocodingResult, isCompleteGeocodingResult } from './locationAutocompleteUtils';

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

interface LocationAutocompleteProps {
    visible: boolean;
    onClose: () => void;
    onSelectAddress: (result: GeocodingResult, complete: boolean) => void;
    value?: string;
    allowIncompleteAddress?: boolean;
}

/** Address search for hosts. To choose a city, use `CityPicker`. */
export function LocationAutocomplete({
    visible,
    onClose,
    onSelectAddress,
    value = '',
    allowIncompleteAddress = false,
}: LocationAutocompleteProps) {
    const [query, setQuery] = useState(value);
    const [results, setResults] = useState<GeocodingSuggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [sessionToken, setSessionToken] = useState(() => Crypto.randomUUID());
    const wasVisible = useRef(false);
    const debouncedQuery = useDebounce(query, 300);
    const hasQuery = query.trim().length > 2;

    // Search when debounced query changes
    useEffect(() => {
        let cancelled = false;

        async function search() {
            if (!visible || !debouncedQuery.trim()) {
                setResults([]);
                setErrorMessage('');
                setLoading(false);
                return;
            }

            setLoading(true);
            setErrorMessage('');
            try {
                const addresses = await locationService.searchAddresses(debouncedQuery, sessionToken);
                if (!cancelled) setResults(addresses);
            } catch (error) {
                if (!cancelled) {
                    setResults([]);
                    setErrorMessage(friendlyErrorMessage(error, 'Não foi possível buscar endereços. Tente novamente.'));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void search();

        return () => {
            cancelled = true;
        };
    }, [debouncedQuery, sessionToken, visible]);

    useEffect(() => {
        if (visible && !wasVisible.current) {
            setQuery(value);
            setResults([]);
            setErrorMessage('');
            setSessionToken(Crypto.randomUUID());
        }
        wasVisible.current = visible;
    }, [visible, value]);

    const handleSelect = async (suggestion: GeocodingSuggestion) => {
        setConfirming(true);
        setErrorMessage('');
        try {
            const result = await locationService.retrieveAddress(suggestion.id, sessionToken);
            if (!hasUsableGeocodingResult(result)) {
                setErrorMessage('Este resultado não possui uma localização exata. Escolha outra opção abaixo ou ajuste a busca.');
                return;
            }

            const complete = isCompleteGeocodingResult(result);
            if (!complete && !allowIncompleteAddress) {
                setErrorMessage('Este resultado não possui cidade e estado completos. Escolha outra opção abaixo.');
                return;
            }

            onSelectAddress(result, complete);
            onClose();
        } catch (error) {
            setErrorMessage(friendlyErrorMessage(error, 'Não foi possível confirmar o endereço. Você pode tentar outra opção.'));
        } finally {
            setConfirming(false);
        }
    };

    const waiting = loading || confirming;

    return (
        <SearchModal
            visible={visible}
            title="Buscar endereço"
            placeholder="Digite rua, número e cidade"
            query={query}
            onChangeQuery={(nextQuery) => {
                setQuery(nextQuery);
                setErrorMessage('');
            }}
            onClose={onClose}
        >
            {waiting && (
                <View style={styles.message}>
                    <ActivityIndicator size="small" color={Palette.orangeDeep} />
                    <Text style={styles.messageText}>{confirming ? 'Confirmando o endereço...' : 'Buscando...'}</Text>
                </View>
            )}

            {!!errorMessage && !waiting && (
                <View style={styles.message} accessible accessibilityRole="alert">
                    <Ionicons name="alert-circle-outline" size={18} color={Palette.danger} />
                    <Text style={[styles.messageText, styles.errorText]}>{errorMessage}</Text>
                </View>
            )}

            {!waiting && (
                <FlatList
                    data={results}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <SearchResultRow title={item.name} subtitle={item.description} onPress={() => void handleSelect(item)} />
                    )}
                    keyboardShouldPersistTaps="always"
                    keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    contentContainerStyle={styles.results}
                    ListEmptyComponent={errorMessage ? undefined : hasQuery && debouncedQuery === query ? (
                        <SearchEmptyState
                            title="Não encontramos esse endereço"
                            message="Tente incluir o número e a cidade, ou buscar pelo nome do lugar."
                        />
                    ) : (
                        <Text style={styles.hint}>
                            Digite pelo menos 3 letras. Antes da confirmação, os participantes veem só a cidade.
                        </Text>
                    )}
                />
            )}

            {hasQuery && (
                <TouchableOpacity
                    accessibilityRole="link"
                    onPress={() => void Linking.openURL('https://www.geoapify.com/')}
                    style={styles.attribution}
                >
                    <Text style={styles.attributionText}>Powered by Geoapify</Text>
                </TouchableOpacity>
            )}
        </SearchModal>
    );
}

const styles = StyleSheet.create({
    message: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.lg },
    messageText: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    errorText: { color: Palette.danger },
    results: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.lg },
    hint: { fontSize: 14, lineHeight: 20, color: Palette.muted },
    attribution: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    attributionText: { fontSize: 12, color: Palette.muted, textDecorationLine: 'underline' },
});
