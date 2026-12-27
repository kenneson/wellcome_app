import { AppIcon } from '@/components/ui/icon';
import { SelectionPill } from '@/components/ui/SelectionPill';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { normalizeList, toggleItem } from './profileOptions';

type ChipListFieldProps = {
    label: string;
    options: readonly string[];
    values: string[];
    onChange: (values: string[]) => void;
    /** Example for the "Outro" field. */
    placeholder: string;
};

/** Pick from common answers, or type one that is not listed. */
export function ChipListField({ label, options, values, onChange, placeholder }: ChipListFieldProps) {
    const [adding, setAdding] = useState(false);
    const [text, setText] = useState('');
    const extras = values.filter((value) => !options.includes(value));

    const add = () => {
        if (text.trim()) onChange(normalizeList([...values, ...text.split(',')], options));
        setText('');
        setAdding(false);
    };

    return (
        <View style={styles.field}>
            <View style={styles.labelRow}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.hint}>Opcional</Text>
            </View>
            <View style={styles.chips}>
                {[...options, ...extras].map((item) => (
                    <SelectionPill key={item} label={item} selected={values.includes(item)} onPress={() => onChange(toggleItem(values, item))} />
                ))}
                {!adding && (
                    <TouchableOpacity style={styles.other} onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel={`Adicionar outra opção em ${label}`}>
                        <AppIcon name="add" size={16} color={Palette.orangeDeep} />
                        <Text style={styles.otherText}>Outro</Text>
                    </TouchableOpacity>
                )}
            </View>
            {adding && (
                <View style={styles.addRow}>
                    <TextInput
                        style={styles.input}
                        value={text}
                        onChangeText={setText}
                        onSubmitEditing={add}
                        onBlur={add}
                        placeholder={placeholder}
                        placeholderTextColor={Palette.placeholder}
                        accessibilityLabel={`Outra opção em ${label}`}
                        autoCapitalize="sentences"
                        returnKeyType="done"
                        maxLength={60}
                        autoFocus
                    />
                    <TouchableOpacity style={styles.addButton} onPress={add} accessibilityRole="button">
                        <Text style={styles.addText}>Adicionar</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    field: { marginBottom: Spacing.lg },
    labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginBottom: Spacing.sm },
    label: { flex: 1, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: Palette.inkSoft },
    hint: { fontSize: 12, color: Palette.muted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    other: {
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: Palette.orangeDeep,
    },
    otherText: { fontSize: 13, fontWeight: '800', color: Palette.orangeDeep },
    addRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
    input: {
        flex: 1,
        minHeight: 48,
        paddingHorizontal: Spacing.lg,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        fontSize: 16,
        color: Palette.ink,
    },
    addButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: BorderRadius.full, backgroundColor: Palette.orangeSoft },
    addText: { fontSize: 14, fontWeight: '800', color: Palette.orangeDeep },
});
