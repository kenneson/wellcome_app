import { AppIcon } from '@/components/ui/icon';
import { SearchEmptyState, SearchModal } from '@/components/ui/SearchModal';
import { SelectionPill } from '@/components/ui/SelectionPill';
import { WellcomeButton } from '@/components/ui/wellcome';
import { CUISINE_TYPES, MAX_CUISINES, suggestedCuisines } from '@/entities/event/model/options';
import { Palette, Spacing } from '@/shared/constants/theme';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface CuisinePickerProps {
    selected: string[];
    onToggle: (cuisine: string) => void;
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The most common cuisines at hand, and the full list one tap away. */
export function CuisinePicker({ selected, onToggle }: CuisinePickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const full = selected.length >= MAX_CUISINES;
    const found = useMemo(() => {
        const search = plain(query.trim());
        return search ? CUISINE_TYPES.filter((item) => plain(item).includes(search)) : CUISINE_TYPES;
    }, [query]);

    const close = () => {
        setOpen(false);
        setQuery('');
    };

    const pills = (items: readonly string[]) => (
        <View style={styles.pills}>
            {items.map((item) => (
                <SelectionPill
                    key={item}
                    label={item}
                    selected={selected.includes(item)}
                    disabled={full && !selected.includes(item)}
                    onPress={() => onToggle(item)}
                />
            ))}
        </View>
    );
    const count = full
        ? `Você já escolheu ${MAX_CUISINES}. Para trocar, toque em uma delas.`
        : `${selected.length} de ${MAX_CUISINES} escolhidas`;

    return (
        <View>
            {pills(suggestedCuisines(selected))}
            <View style={styles.footer}>
                <Text style={styles.count}>{count}</Text>
                <TouchableOpacity style={styles.more} onPress={() => setOpen(true)} accessibilityRole="button">
                    <AppIcon name="search" size={16} color={Palette.orangeDeep} />
                    <Text style={styles.moreText}>Ver todas</Text>
                </TouchableOpacity>
            </View>

            <SearchModal
                visible={open}
                title="Culinárias"
                placeholder="Buscar culinária"
                query={query}
                onChangeQuery={setQuery}
                onClose={close}
                autoFocus={false}
            >
                <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
                    {found.length > 0 ? pills(found) : (
                        <SearchEmptyState title="Não encontramos essa culinária" message="Tente outro nome ou escolha Variada." />
                    )}
                </ScrollView>
                <SafeAreaView edges={['bottom']} style={styles.modalFooter}>
                    <Text style={styles.count} accessibilityLiveRegion="polite">{count}</Text>
                    <WellcomeButton label="Concluir" onPress={close} />
                </SafeAreaView>
            </SearchModal>
        </View>
    );
}

const styles = StyleSheet.create({
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.sm },
    count: { flex: 1, fontSize: 13, lineHeight: 18, color: Palette.inkSoft },
    more: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: Spacing.md },
    moreText: { fontSize: 14, fontWeight: '800', color: Palette.orangeDeep },
    list: { padding: Spacing.xl },
    modalFooter: {
        gap: Spacing.sm,
        paddingHorizontal: Spacing.xl,
        paddingTop: Spacing.md,
        paddingBottom: Spacing.lg,
        borderTopWidth: 1,
        borderTopColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
});
