import { showDialog } from '@/shared/lib/dialog';
import { AppIcon } from '@/components/ui/icon';
import { WellcomeField } from '@/components/ui/wellcome';
import { DISH_CATEGORIES } from '@/entities/event/model/options';
import { Dish } from '@/entities/event/model/types';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

interface DishInputCardProps {
    index: number;
    total: number;
    dish: Dish;
    expanded: boolean;
    errors?: { name?: string; category?: string };
    onToggle: () => void;
    onUpdate: (updates: Partial<Dish>) => void;
    onRemove: () => void;
    onDuplicate: () => void;
    onMove: (direction: -1 | 1) => void;
}

export function DishInputCard({ index, total, dish, expanded, errors, onToggle, onUpdate, onRemove, onDuplicate, onMove }: DishInputCardProps) {
    const category = DISH_CATEGORIES.find((item) => item.value === dish.category)?.label;
    const name = dish.name.trim() || `Prato ${index + 1}`;
    const hasError = !!errors?.name || !!errors?.category;

    const remove = () => {
        if (!dish.name.trim() && !dish.description.trim()) {
            onRemove();
            return;
        }
        showDialog('Remover prato?', `“${name}” sai do cardápio.`, [
            { text: 'Voltar', style: 'cancel' },
            { text: 'Remover', style: 'destructive', onPress: onRemove },
        ], 'trash-outline');
    };

    return (
        <View style={[styles.card, hasError && styles.cardError]}>
            <TouchableOpacity
                style={styles.summary}
                onPress={onToggle}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${category ?? 'sem categoria'}`}
                accessibilityState={{ expanded }}
            >
                <View style={styles.indexBadge}>
                    <Text style={styles.indexText}>{index + 1}</Text>
                </View>
                <View style={styles.summaryText}>
                    <Text style={styles.dishName} numberOfLines={1}>{name}</Text>
                    <Text style={styles.dishCategory}>{category ?? 'Falta escolher a categoria'}</Text>
                </View>
                <AppIcon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={Palette.muted} />
            </TouchableOpacity>

            {expanded && (
                <View style={styles.body}>
                    <WellcomeField label="Nome do prato" error={errors?.name}>
                        <TextInput
                            style={styles.input}
                            placeholder="Ex.: Tainha assada"
                            placeholderTextColor={Palette.placeholder}
                            accessibilityLabel="Nome do prato"
                            value={dish.name}
                            maxLength={80}
                            onChangeText={(value) => onUpdate({ name: value })}
                        />
                    </WellcomeField>

                    <Text style={styles.label}>Categoria</Text>
                    <View style={styles.chips} accessibilityRole="radiogroup">
                        {DISH_CATEGORIES.map((item) => {
                            const selected = dish.category === item.value;
                            return (
                                <TouchableOpacity
                                    key={item.value}
                                    onPress={() => onUpdate({ category: item.value })}
                                    style={[styles.chip, selected && styles.chipSelected]}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected }}
                                >
                                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item.label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    {errors?.category ? <Text style={styles.error} accessibilityRole="alert">{errors.category}</Text> : null}

                    <View style={styles.descriptionField}>
                        <WellcomeField label="Descrição" hint="opcional">
                            <TextInput
                                style={[styles.input, styles.inputMultiline]}
                                placeholder="Ingredientes principais e modo de preparo"
                                placeholderTextColor={Palette.placeholder}
                                accessibilityLabel="Descrição do prato, opcional"
                                value={dish.description}
                                maxLength={300}
                                onChangeText={(value) => onUpdate({ description: value })}
                                multiline
                                textAlignVertical="top"
                            />
                        </WellcomeField>
                    </View>

                    <View style={styles.toolbar}>
                        {total > 1 ? <DishAction icon="arrow-up" label="Subir" disabled={index === 0} onPress={() => onMove(-1)} /> : null}
                        {total > 1 ? <DishAction icon="arrow-down" label="Descer" disabled={index === total - 1} onPress={() => onMove(1)} /> : null}
                        <DishAction icon="copy-outline" label="Duplicar" onPress={onDuplicate} />
                        {total > 1 ? <DishAction icon="trash-outline" label="Remover" danger onPress={remove} /> : null}
                    </View>
                </View>
            )}
        </View>
    );
}

function DishAction({ icon, label, onPress, disabled = false, danger = false }: { icon: string; label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
    const color = danger ? Palette.danger : Palette.inkSoft;
    return (
        <TouchableOpacity
            style={[styles.action, disabled && styles.actionDisabled]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${label} prato`}
            accessibilityState={{ disabled }}
        >
            <AppIcon name={icon} size={20} color={color} />
            <Text style={[styles.actionText, { color }]}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: {
        overflow: 'hidden',
        marginBottom: Spacing.md,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    cardError: { borderColor: Palette.danger },
    summary: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: 14, paddingVertical: Spacing.md },
    indexBadge: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: Palette.orangeSoft },
    indexText: { fontSize: 13, fontWeight: '800', color: Palette.orangeDeep },
    summaryText: { flex: 1, gap: 2 },
    dishName: { fontSize: 16, fontWeight: '800', color: Palette.ink },
    dishCategory: { fontSize: 13, color: Palette.muted },
    body: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.lineSoft },
    label: { marginBottom: Spacing.sm, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: Palette.inkSoft },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.surface },
    chipSelected: { borderColor: Palette.orangeDeep, backgroundColor: Palette.orangeSoft },
    chipText: { fontSize: 14, fontWeight: '700', color: Palette.inkSoft },
    chipTextSelected: { color: Palette.orangeDarker },
    error: { marginTop: Spacing.sm, fontSize: 13, color: Palette.danger },
    descriptionField: { marginTop: Spacing.lg },
    input: { minHeight: 48, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, fontSize: 16, color: Palette.ink },
    inputMultiline: { minHeight: 80 },
    toolbar: { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: Palette.lineSoft, paddingTop: Spacing.sm },
    action: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
    actionDisabled: { opacity: 0.35 },
    actionText: { fontSize: 12, fontWeight: '700' },
});
