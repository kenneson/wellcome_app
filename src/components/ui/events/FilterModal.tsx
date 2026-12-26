import { AppIcon as Ionicons } from '@/components/ui/icon';
import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { WellcomeButton } from '@/components/ui/wellcome';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface FilterCriteria {
    priceMin?: string;
    priceMax?: string;
    cuisine?: string[];
    vibe?: string[];
    radiusInKm?: number;
}

interface FilterModalProps {
    visible: boolean;
    onClose: () => void;
    onApply: (filters: FilterCriteria) => void;
    initialFilters?: FilterCriteria;
}

const CUISINE_TYPES = [
    'Brasileira', 'Italiana', 'Japonesa', 'Mexicana',
    'Árabe', 'Vegana', 'Vegetariana', 'Churrasco',
    'Pizza', 'Hamburguer', 'Doces', 'Variada'
];

const VIBES = [
    'Família', 'Networking', 'Espiritual', 'Casual',
    'Romântico', 'Festa', 'Jantar a dois', 'Negócios'
];

const DEFAULT_RADIUS_KM = 60;
const RADIUS_OPTIONS = [10, 25, 60, 100];

export function FilterModal({ visible, onClose, onApply, initialFilters }: FilterModalProps) {
    const insets = useSafeAreaInsets();
    const [priceError, setPriceError] = useState<string | null>(null);
    const [priceMin, setPriceMin] = useState(initialFilters?.priceMin || '');
    const [priceMax, setPriceMax] = useState(initialFilters?.priceMax || '');
    const [selectedCuisines, setSelectedCuisines] = useState<string[]>(initialFilters?.cuisine || []);
    const [selectedVibes, setSelectedVibes] = useState<string[]>(initialFilters?.vibe || []);
    const [radiusInKm, setRadiusInKm] = useState(initialFilters?.radiusInKm || DEFAULT_RADIUS_KM);

    useEffect(() => {
        if (!visible) return;

        setPriceError(null);
        setPriceMin(initialFilters?.priceMin || '');
        setPriceMax(initialFilters?.priceMax || '');
        setSelectedCuisines(initialFilters?.cuisine || []);
        setSelectedVibes(initialFilters?.vibe || []);
        setRadiusInKm(initialFilters?.radiusInKm || DEFAULT_RADIUS_KM);
    }, [initialFilters, visible]);

    const toggleCuisine = (cuisine: string) => {
        if (selectedCuisines.includes(cuisine)) {
            setSelectedCuisines(prev => prev.filter(c => c !== cuisine));
        } else {
            setSelectedCuisines(prev => [...prev, cuisine]);
        }
    };

    const toggleVibe = (vibe: string) => {
        if (selectedVibes.includes(vibe)) {
            setSelectedVibes(prev => prev.filter(v => v !== vibe));
        } else {
            setSelectedVibes(prev => [...prev, vibe]);
        }
    };

    const handleApply = () => {
        const normalizedMin = priceMin.trim().replace(',', '.');
        const normalizedMax = priceMax.trim().replace(',', '.');
        const minValue = normalizedMin ? Number(normalizedMin) : undefined;
        const maxValue = normalizedMax ? Number(normalizedMax) : undefined;

        if ((minValue !== undefined && !Number.isFinite(minValue)) ||
            (maxValue !== undefined && !Number.isFinite(maxValue))) {
            setPriceError('Digite só números, como 50 ou 89,90.');
            return;
        }

        if (minValue !== undefined && maxValue !== undefined && minValue > maxValue) {
            setPriceError('O mínimo precisa ser menor que o máximo.');
            return;
        }

        onApply({
            priceMin: normalizedMin,
            priceMax: normalizedMax,
            cuisine: selectedCuisines,
            vibe: selectedVibes,
            radiusInKm,
        });
        onClose();
    };

    const handleClear = () => {
        setPriceMin('');
        setPriceMax('');
        setSelectedCuisines([]);
        setSelectedVibes([]);
        setRadiusInKm(DEFAULT_RADIUS_KM);
        setPriceError(null);
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <View style={styles.modalContainer}>
                    <View style={styles.header}>
                        <TouchableOpacity
                            onPress={onClose}
                            style={styles.headerAction}
                            accessibilityRole="button"
                            accessibilityLabel="Fechar filtros"
                        >
                            <Ionicons name="close" size={24} color={Palette.ink} />
                        </TouchableOpacity>
                        <Text style={styles.title}>Filtros</Text>
                        <TouchableOpacity
                            onPress={handleClear}
                            style={styles.headerAction}
                            accessibilityRole="button"
                            accessibilityLabel="Limpar filtros"
                        >
                            <Text style={styles.clearText}>Limpar</Text>
                        </TouchableOpacity>
                    </View>

                    <KeyboardAwareScrollView
                        enableOnAndroid={true}
                        extraScrollHeight={40}
                        extraHeight={120}
                        enableResetScrollToCoords={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.content}
                    >
                        <Text style={styles.sectionTitle} accessibilityRole="header">Distância</Text>
                        <View style={styles.radiusOptions}>
                            {RADIUS_OPTIONS.map((radius) => (
                                <TouchableOpacity
                                    key={radius}
                                    style={[
                                        styles.chip,
                                        styles.radiusOption,
                                        radiusInKm === radius && styles.chipSelected,
                                    ]}
                                    onPress={() => setRadiusInKm(radius)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: radiusInKm === radius }}
                                    accessibilityLabel={`Buscar eventos em até ${radius} quilômetros`}
                                >
                                    <Text style={[
                                        styles.chipText,
                                        radiusInKm === radius && styles.chipTextSelected,
                                    ]}>
                                        {radius} km
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.divider} />

                        {/* Price Range */}
                        <Text style={styles.sectionTitle} accessibilityRole="header">Faixa de preço</Text>
                        <View style={styles.row}>
                            <View style={[styles.inputContainer, !!priceError && styles.inputError]}>
                                <Text style={styles.currencyPrefix}>R$</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Mínimo"
                                    placeholderTextColor={Palette.placeholder}
                                    keyboardType="decimal-pad"
                                    value={priceMin}
                                    onChangeText={(value) => { setPriceMin(value); setPriceError(null); }}
                                    accessibilityLabel="Preço mínimo em reais"
                                />
                            </View>
                            <Text style={styles.separator}>a</Text>
                            <View style={[styles.inputContainer, !!priceError && styles.inputError]}>
                                <Text style={styles.currencyPrefix}>R$</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Máximo"
                                    placeholderTextColor={Palette.placeholder}
                                    keyboardType="decimal-pad"
                                    value={priceMax}
                                    onChangeText={(value) => { setPriceMax(value); setPriceError(null); }}
                                    accessibilityLabel="Preço máximo em reais"
                                />
                            </View>
                        </View>
                        {priceError ? <Text style={styles.errorText} accessibilityRole="alert">{priceError}</Text> : null}

                        <View style={styles.divider} />

                        {/* Cuisine */}
                        <Text style={styles.sectionTitle} accessibilityRole="header">Tipo de comida</Text>
                        <View style={styles.chipsContainer}>
                            {CUISINE_TYPES.map(cuisine => (
                                <TouchableOpacity
                                    key={cuisine}
                                    style={[
                                        styles.chip,
                                        selectedCuisines.includes(cuisine) && styles.chipSelected
                                    ]}
                                    onPress={() => toggleCuisine(cuisine)}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: selectedCuisines.includes(cuisine) }}
                                >
                                    <Text style={[
                                        styles.chipText,
                                        selectedCuisines.includes(cuisine) && styles.chipTextSelected
                                    ]}>{cuisine}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.divider} />

                        {/* Vibe */}
                        <Text style={styles.sectionTitle} accessibilityRole="header">Clima do evento</Text>
                        <View style={styles.chipsContainer}>
                            {VIBES.map(vibe => (
                                <TouchableOpacity
                                    key={vibe}
                                    style={[
                                        styles.chip,
                                        selectedVibes.includes(vibe) && styles.chipSelected
                                    ]}
                                    onPress={() => toggleVibe(vibe)}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: selectedVibes.includes(vibe) }}
                                >
                                    <Text style={[
                                        styles.chipText,
                                        selectedVibes.includes(vibe) && styles.chipTextSelected
                                    ]}>{vibe}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                    </KeyboardAwareScrollView>

                    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
                        <WellcomeButton label="Aplicar filtros" onPress={handleApply} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: Palette.scrim, justifyContent: 'flex-end' },
    modalContainer: {
        height: '85%',
        borderTopLeftRadius: BorderRadius.sheet,
        borderTopRightRadius: BorderRadius.sheet,
        backgroundColor: Palette.paper,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
    },
    headerAction: { minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 18, fontWeight: '800', color: Palette.ink },
    clearText: { fontSize: 14, fontWeight: '800', color: Palette.orangeDeep },
    content: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl },
    sectionTitle: { marginBottom: Spacing.md, fontSize: 16, fontWeight: '800', color: Palette.ink },
    row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
    radiusOptions: { flexDirection: 'row', gap: Spacing.sm },
    radiusOption: { flex: 1, alignItems: 'center', paddingHorizontal: Spacing.xs },
    inputContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 48,
        paddingHorizontal: Spacing.lg,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    inputError: { borderColor: Palette.danger },
    currencyPrefix: { marginRight: Spacing.xs, fontSize: 16, color: Palette.inkSoft },
    input: { flex: 1, minHeight: 46, fontSize: 16, color: Palette.ink },
    separator: { fontSize: 14, color: Palette.muted },
    errorText: { marginTop: Spacing.sm, fontSize: 13, color: Palette.danger },
    divider: { height: Spacing.xxl },
    chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    chip: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: Spacing.lg,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    chipSelected: { borderColor: Palette.orangeDeep, backgroundColor: Palette.orangeSoft },
    chipText: { fontSize: 14, fontWeight: '600', color: Palette.inkSoft },
    chipTextSelected: { fontWeight: '800', color: Palette.orangeDarker },
    footer: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Palette.line },
});
