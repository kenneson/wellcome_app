import { SearchEmptyState, SearchModal, SearchResultRow } from '@/components/ui/SearchModal';
import { eventService } from '@/services/api/EventService';
import { Palette, Spacing } from '@/shared/constants/theme';
import { getCapitals, matchMunicipality, searchMunicipalities, type Municipality } from '@/shared/lib/municipalities';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, SectionList, StyleSheet, Text } from 'react-native';

const CAPITALS_SHOWN = 12;

type CityPickerProps = {
    visible: boolean;
    onClose: () => void;
    onSelect: (city: Municipality) => void;
    /** City in use now, marked in the list. */
    selectedName?: string | null;
    onUseCurrentLocation?: () => void;
};

/** City search that works without internet and never opens empty. */
export function CityPicker({ visible, onClose, onSelect, selectedName, onUseCurrentLocation }: CityPickerProps) {
    const [query, setQuery] = useState('');
    const [withEvents, setWithEvents] = useState<Municipality[]>([]);

    useEffect(() => {
        if (!visible) return;
        let cancelled = false;
        eventService.listEvents({})
            .then((events) => {
                if (cancelled) return;
                const cities = events.flatMap((event) => matchMunicipality(event.city, event.state) ?? []);
                setWithEvents([...new Map(cities.map((city) => [city.id, city])).values()].slice(0, 6));
            })
            .catch(() => undefined); // Only a shortcut: the search works without it.
        return () => { cancelled = true; };
    }, [visible]);

    const searching = query.trim().length > 0;
    const sections = useMemo(() => {
        if (searching) {
            const found = searchMunicipalities(query);
            return found.length > 0 ? [{ title: '', data: found }] : [];
        }
        const eventIds = new Set(withEvents.map((city) => city.id));
        return [
            { title: 'Com eventos marcados', data: withEvents },
            { title: 'Capitais', data: visible ? getCapitals(CAPITALS_SHOWN).filter((city) => !eventIds.has(city.id)) : [] },
        ].filter((section) => section.data.length > 0);
    }, [query, searching, visible, withEvents]);

    const close = () => {
        setQuery('');
        onClose();
    };

    return (
        <SearchModal
            visible={visible}
            title="Escolha sua cidade"
            placeholder="Digite o nome da cidade"
            query={query}
            onChangeQuery={setQuery}
            onClose={close}
        >
            <SectionList
                sections={sections}
                keyExtractor={(city) => String(city.id)}
                keyboardShouldPersistTaps="always"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                contentContainerStyle={styles.content}
                stickySectionHeadersEnabled={false}
                ListHeaderComponent={!searching && onUseCurrentLocation ? (
                    <SearchResultRow
                        icon="navigate-outline"
                        title="Usar minha localização"
                        subtitle="Mostra os eventos perto de onde você está"
                        onPress={() => {
                            close();
                            // The phone's own prompts can't open while this screen is still closing.
                            setTimeout(onUseCurrentLocation, 400);
                        }}
                    />
                ) : undefined}
                renderSectionHeader={({ section }) => section.title
                    ? <Text style={styles.sectionTitle} accessibilityRole="header">{section.title}</Text>
                    : null}
                renderItem={({ item }) => (
                    <SearchResultRow
                        title={item.name}
                        subtitle={item.state}
                        selected={item.name === selectedName}
                        onPress={() => {
                            onSelect(item);
                            close();
                        }}
                    />
                )}
                ListEmptyComponent={searching ? (
                    <SearchEmptyState
                        title="Não encontramos essa cidade"
                        message="Confira a escrita ou digite só o começo do nome, sem o bairro."
                    />
                ) : undefined}
            />
        </SearchModal>
    );
}

const styles = StyleSheet.create({
    content: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xxl },
    sectionTitle: { marginTop: Spacing.xl, marginBottom: Spacing.xs, fontSize: 13, fontWeight: '800', color: Palette.muted },
});
