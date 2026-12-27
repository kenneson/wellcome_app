import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

type SearchModalProps = {
    visible: boolean;
    title: string;
    placeholder: string;
    query: string;
    onChangeQuery: (query: string) => void;
    onClose: () => void;
    children: React.ReactNode;
    /** Opens the keyboard right away; turn off when there is a list worth reading first. */
    autoFocus?: boolean;
};

/** Full screen search: a title, one field and the results below it. */
export function SearchModal({ visible, title, placeholder, query, onChangeQuery, onClose, children, autoFocus = true }: SearchModalProps) {
    const reducedMotion = useReducedMotion();
    const insets = useSafeAreaInsets();
    // Native modals can lose the provider measurement on iOS. The initial
    // window metrics preserve the Dynamic Island/notch inset in that case.
    const paddingTop = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
    const paddingBottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);

    return (
        <Modal
            visible={visible}
            animationType={reducedMotion ? 'none' : 'slide'}
            transparent={false}
            presentationStyle="fullScreen"
            statusBarTranslucent={false}
            navigationBarTranslucent={false}
            onRequestClose={onClose}
        >
            <View style={[styles.screen, { paddingTop, paddingBottom }]}>
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={onClose}
                        accessibilityRole="button"
                        accessibilityLabel="Fechar"
                        testID="location-modal-close"
                    >
                        <AppIcon name="close" size={24} color={Palette.ink} />
                    </TouchableOpacity>
                    <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>{title}</Text>
                    <View style={styles.headerSpacer} />
                </View>
                <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={styles.searchField}>
                        <AppIcon name="search" size={20} color={Palette.muted} />
                        <TextInput
                            style={styles.input}
                            placeholder={placeholder}
                            placeholderTextColor={Palette.muted}
                            accessibilityLabel={placeholder}
                            value={query}
                            onChangeText={onChangeQuery}
                            autoFocus={autoFocus}
                            autoCorrect={false}
                            clearButtonMode="never"
                            returnKeyType="search"
                        />
                        {query.length > 0 && (
                            <TouchableOpacity
                                onPress={() => onChangeQuery('')}
                                style={styles.clearButton}
                                accessibilityRole="button"
                                accessibilityLabel="Limpar busca"
                            >
                                <AppIcon name="close-circle" size={20} color={Palette.muted} />
                            </TouchableOpacity>
                        )}
                    </View>
                    {children}
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

type SearchResultRowProps = {
    icon?: string;
    title: string;
    subtitle?: string;
    selected?: boolean;
    onPress: () => void;
};

export function SearchResultRow({ icon = 'location-outline', title, subtitle, selected = false, onPress }: SearchResultRowProps) {
    return (
        <TouchableOpacity
            style={styles.row}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
            accessibilityState={{ selected }}
        >
            <View style={styles.rowIcon}>
                <AppIcon name={icon} size={20} color={Palette.orangeDeep} />
            </View>
            <View style={styles.rowTexts}>
                <Text style={styles.rowTitle}>{title}</Text>
                {subtitle ? <Text style={styles.rowSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
            </View>
            {selected ? <AppIcon name="checkmark-circle" size={20} color={Palette.green} /> : null}
        </TouchableOpacity>
    );
}

export function SearchEmptyState({ title, message }: { title: string; message: string }) {
    return (
        <View style={styles.empty} accessibilityLiveRegion="polite">
            <AppIcon name="search-outline" size={36} color={Palette.orangeDeep} />
            <Text style={styles.emptyTitle}>{title}</Text>
            <Text style={styles.emptyMessage}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: Palette.paper },
    header: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: Spacing.md },
    closeButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    headerSpacer: { width: 48 },
    title: { flex: 1, fontSize: 18, fontWeight: '800', color: Palette.ink, textAlign: 'center' },
    searchField: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        minHeight: 52,
        marginHorizontal: Spacing.xl,
        marginBottom: Spacing.md,
        paddingLeft: Spacing.lg,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    input: { flex: 1, minHeight: 50, fontSize: 16, color: Palette.ink },
    clearButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        minHeight: 64,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: Palette.line,
    },
    rowIcon: {
        width: 40,
        height: 40,
        borderRadius: BorderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.orangeSoft,
    },
    rowTexts: { flex: 1, gap: 2 },
    rowTitle: { fontSize: 16, fontWeight: '700', color: Palette.ink },
    rowSubtitle: { fontSize: 13, lineHeight: 18, color: Palette.muted },
    empty: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.xxxl },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: Palette.ink, textAlign: 'center' },
    emptyMessage: { fontSize: 14, lineHeight: 20, color: Palette.muted, textAlign: 'center' },
});
